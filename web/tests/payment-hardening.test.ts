/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import {
  applyRefundOutcome,
  claimPaytrRefund,
  countCouponRedemptions,
  deductStockForOrder,
  findOrderByNumber,
  loadCurrentProductsCatalog,
  persistProductsCatalog,
  recordPaymentAudit,
  restockOrderItems,
  saveOrderRecord,
  settlePaytrRefund,
  transitionPendingOrderPayment,
} from "../src/lib/order-store.ts";
import {
  buildPaytrBasketBase64,
  formatPaytrMerchantOid,
  isPublicIpAddress,
  isValidRefundAmount,
  parseRequestedRefundAmount,
  requestPaytrIframeToken,
  requestPaytrRefund,
  validateAndApplyCoupon,
  verifyCartPrices,
  STANDARD_SHIPPING_FEE,
} from "../src/lib/payment-service.ts";
import { calculateOrderTotals } from "../src/lib/cart-pricing.ts";
import { DEFAULT_STORE_PRODUCTS } from "../src/lib/store-service.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import type { CartItem, CouponConfig, Order } from "../src/types/index.ts";

const LIVE_CATALOG = [
  { id: "prod-01", title: "Üçlü Takım", price: 4500, discountPrice: 4000, inStock: true },
  { id: "prod-02", title: "İpek Gömlek", price: 800, inStock: true },
] as StoreProduct[];

const SIZED_PRODUCT = {
  id: "sized-01",
  title: "Keten Gömlek",
  price: 500,
  inStock: true,
  sizeStocks: { M: 3, L: 0 },
} as StoreProduct;

function cartLine(overrides: Partial<CartItem>): CartItem {
  return {
    id: "line",
    productId: "prod-02",
    title: "İpek Gömlek",
    slug: "ipek-gomlek",
    price: 800,
    size: "Standart",
    color: "Beyaz",
    quantity: 1,
    ...overrides,
  } as CartItem;
}

function makeOrder(orderNumber: string, overrides: Partial<Order> = {}): Order {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    boutiqueId: "b_misbetyy",
    customerName: "Test Müşteri",
    customerEmail: "test@example.com",
    customerPhone: "0532 555 44 33",
    shippingAddress: "Test Mahallesi No:1",
    shippingCity: "Konya",
    paymentMethod: "credit_card",
    paymentStatus: "paid",
    orderStatus: "received",
    totalAmount: 1200,
    shippingFee: 0,
    discountAmount: 0,
    items: [
      {
        id: `item-${orderNumber}-1`,
        orderId: `ord-${orderNumber}`,
        productId: "prod-1",
        productTitle: "Krem İpek Elbise",
        size: "36",
        color: "Krem",
        unitPrice: 1200,
        quantity: 1,
        subtotal: 1200,
      },
    ],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

async function withPaytrEnv<T>(fn: () => Promise<T>): Promise<T> {
  const previous = {
    id: process.env.PAYTR_MERCHANT_ID,
    key: process.env.PAYTR_MERCHANT_KEY,
    salt: process.env.PAYTR_MERCHANT_SALT,
    fallbackIp: process.env.PAYTR_FALLBACK_USER_IP,
  };
  process.env.PAYTR_MERCHANT_ID = "123456";
  process.env.PAYTR_MERCHANT_KEY = "test_key_only";
  process.env.PAYTR_MERCHANT_SALT = "test_salt_only";
  delete process.env.PAYTR_FALLBACK_USER_IP;
  try {
    return await fn();
  } finally {
    for (const [name, value] of [
      ["PAYTR_MERCHANT_ID", previous.id],
      ["PAYTR_MERCHANT_KEY", previous.key],
      ["PAYTR_MERCHANT_SALT", previous.salt],
      ["PAYTR_FALLBACK_USER_IP", previous.fallbackIp],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

// ---------- Pricing: live catalog only, strict quantities, tracked-stock variants ----------

test("Pricing: a product that is missing from the live catalog is rejected, even if seed data has it", () => {
  const seedProduct = DEFAULT_STORE_PRODUCTS[0];
  const result = verifyCartPrices(
    [cartLine({ productId: seedProduct.id, title: seedProduct.title, price: 1 })],
    LIVE_CATALOG
  );
  assert.equal(result.valid, false);
  assert.match(result.error || "", /mevcut değil|no longer available/i);

  const emptyCatalog = verifyCartPrices([cartLine({ productId: "prod-02" })], []);
  assert.equal(emptyCatalog.valid, false);
});

test("Pricing: quantities outside 1-20 or not whole numbers are rejected instead of clamped", () => {
  for (const quantity of [0, 21, 2.5, Number.NaN]) {
    const result = verifyCartPrices([cartLine({ quantity })], LIVE_CATALOG);
    assert.equal(result.valid, false, `quantity ${quantity} must be rejected`);
  }
  const ok = verifyCartPrices([cartLine({ quantity: 20 })], LIVE_CATALOG);
  assert.equal(ok.valid, true);
  assert.equal(ok.summary?.items[0].quantity, 20);
});

test("Pricing: a product that tracks sizes cannot be bought in a size it has no stock entry for", () => {
  const catalog = [SIZED_PRODUCT];
  const withoutSize = verifyCartPrices(
    [cartLine({ productId: "sized-01", title: "Keten Gömlek", size: "", color: "" })],
    catalog
  );
  assert.equal(withoutSize.valid, false);
  assert.match(withoutSize.error || "", /stokta tanımlı değildir/);

  const unknownSize = verifyCartPrices(
    [cartLine({ productId: "sized-01", title: "Keten Gömlek", size: "XL", color: "" })],
    catalog
  );
  assert.equal(unknownSize.valid, false);

  const soldOutSize = verifyCartPrices(
    [cartLine({ productId: "sized-01", title: "Keten Gömlek", size: "L", color: "" })],
    catalog
  );
  assert.equal(soldOutSize.valid, false);
});

test("Pricing: two lines for the same size are checked against the total quantity", () => {
  const catalog = [SIZED_PRODUCT];
  const twoLines = verifyCartPrices(
    [
      cartLine({ id: "a", productId: "sized-01", title: "Keten Gömlek", size: "M", color: "", quantity: 2 }),
      cartLine({ id: "b", productId: "sized-01", title: "Keten Gömlek", size: "M", color: "", quantity: 2 }),
    ],
    catalog
  );
  assert.equal(twoLines.valid, false, "4 units requested against 3 in stock must be rejected");

  const withinStock = verifyCartPrices(
    [cartLine({ productId: "sized-01", title: "Keten Gömlek", size: "M", color: "", quantity: 3 })],
    catalog
  );
  assert.equal(withinStock.valid, true);
});

test("Pricing: shipping and totals use the same rule for any threshold", () => {
  assert.equal(calculateOrderTotals(1000, 0, 1000).shippingFee, 0);
  assert.equal(calculateOrderTotals(999.99, 0, 1000).shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(calculateOrderTotals(1200, 0, 1500).shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(calculateOrderTotals(1600, 0, 1500).shippingFee, 0);
  // A discount can drop the subtotal under the threshold, and the fee follows the discounted amount.
  const discounted = calculateOrderTotals(1100, 200, 1000);
  assert.equal(discounted.discountedSubtotal, 900);
  assert.equal(discounted.shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(discounted.totalAmount, 900 + STANDARD_SHIPPING_FEE);
});

// ---------- Coupons: usage limits and generic rejections ----------

test("Coupons: maxUses and perCustomer are enforced server-side", () => {
  const coupons: CouponConfig[] = [
    { code: "WELCOME", type: "percent", value: 10, active: true, maxUses: 5, perCustomer: 1 },
  ];
  assert.equal(validateAndApplyCoupon(500, "WELCOME", coupons, false, { total: 5, forCustomer: 0 }).valid, false);
  assert.equal(validateAndApplyCoupon(500, "WELCOME", coupons, false, { total: 1, forCustomer: 1 }).valid, false);
  assert.equal(validateAndApplyCoupon(500, "WELCOME", coupons, false, { total: 1, forCustomer: 0 }).valid, true);
});

test("Coupons: a first-order rejection does not reveal order history and matches an unknown code's reply", () => {
  const coupons: CouponConfig[] = [
    { code: "ILK", type: "fixed", value: 50, active: true, firstOrderOnly: true },
  ];
  const firstOrderReply = validateAndApplyCoupon(500, "ILK", coupons, true);
  const unknownReply = validateAndApplyCoupon(500, "NOPE", coupons, true);
  assert.equal(firstOrderReply.valid, false);
  assert.equal(firstOrderReply.error, unknownReply.error);
  assert.doesNotMatch(firstOrderReply.error || "", /sipariş|order/i);
});

// ---------- Refund amount and PayTR request rules ----------

test("Refunds: a requested amount must be a valid money value no larger than the remainder", () => {
  assert.deepEqual(parseRequestedRefundAmount(undefined, 100), { amount: 100 });
  assert.deepEqual(parseRequestedRefundAmount("", 100), { amount: 100 });
  assert.deepEqual(parseRequestedRefundAmount(50.5, 100), { amount: 50.5 });
  assert.deepEqual(parseRequestedRefundAmount("50.5", 100), { amount: 50.5 });

  for (const bad of ["50,5", "abc", 0, -5, 0.004, 100.01, "1e3", NaN, Infinity]) {
    assert.ok("error" in parseRequestedRefundAmount(bad, 100), `${String(bad)} must be rejected`);
  }
  assert.equal(isValidRefundAmount(0.01), true);
  assert.equal(isValidRefundAmount(0.005), false);
});

test("Refunds: requestPaytrRefund refuses an invalid amount before it calls PayTR", async () => {
  await withPaytrEnv(async () => {
    const result = await requestPaytrRefund({ merchantOid: "MB20261111", returnAmount: 0.004 });
    assert.equal(result.success, false);
    assert.equal(result.unknownOutcome, undefined);
    assert.match(result.error || "", /Geçersiz iade tutarı/);
  });
});

test("PayTR: a payment without phone or address is refused, and a private client IP is not replaced by a made-up one", async () => {
  await withPaytrEnv(async () => {
    const summary = verifyCartPrices([cartLine({})], LIVE_CATALOG).summary!;
    const base = {
      orderNumber: "MB-2026-TEST1",
      userIp: "78.180.10.20",
      customerName: "Test",
      customerEmail: "test@example.com",
      customerPhone: "0532 555 44 33",
      customerAddress: "Test Mahallesi No:1, Konya",
      summary,
      merchantOkUrl: "https://example.com/ok",
      merchantFailUrl: "https://example.com/fail",
    };

    const noPhone = await requestPaytrIframeToken({ ...base, customerPhone: "" });
    assert.equal(noPhone.success, false);
    assert.match(noPhone.error || "", /telefon|zorunlu/i);

    const noAddress = await requestPaytrIframeToken({ ...base, customerAddress: "" });
    assert.equal(noAddress.success, false);

    const privateIp = await requestPaytrIframeToken({ ...base, userIp: "192.168.1.5" });
    assert.equal(privateIp.success, false);
    assert.match(privateIp.error || "", /IP/);
  });
});

test("PayTR: only publicly routable client IPs are sent (172.16.0.0/12 is exact)", () => {
  assert.equal(isPublicIpAddress("78.180.1.2"), true);
  assert.equal(isPublicIpAddress("172.32.0.1"), true);
  assert.equal(isPublicIpAddress("172.15.255.1"), true);
  assert.equal(isPublicIpAddress("172.16.0.1"), false);
  assert.equal(isPublicIpAddress("172.31.255.254"), false);
  assert.equal(isPublicIpAddress("10.0.0.1"), false);
  assert.equal(isPublicIpAddress("192.168.0.1"), false);
  assert.equal(isPublicIpAddress("127.0.0.1"), false);
  assert.equal(isPublicIpAddress("::1"), false);
  assert.equal(isPublicIpAddress("fd00::1"), false);
  assert.equal(isPublicIpAddress("2001:db8::1"), true);
  assert.equal(isPublicIpAddress("unknown"), false);
  assert.equal(isPublicIpAddress(""), false);
});

test("PayTR: basket rows keep the verified prices and do not include a placeholder", () => {
  const summary = verifyCartPrices([cartLine({ price: 1 })], LIVE_CATALOG).summary!;
  const rows = JSON.parse(Buffer.from(buildPaytrBasketBase64(summary), "base64").toString("utf8"));
  assert.equal(rows[0][1], "800.00");
});

// ---------- D1-backed money behaviour ----------

async function withTestDb(fn: (db: ReturnType<typeof createTestD1Database>) => Promise<void>): Promise<void> {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await fn(db);
  } finally {
    setTestD1Database(null);
    db.close();
  }
}

test("Callbacks: a refunded or failed order is never moved back to paid", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-CB-1", { paymentStatus: "refunded", orderStatus: "cancelled", refundAmount: 1200 }));
    await saveOrderRecord(makeOrder("MB-CB-2", { paymentStatus: "failed", orderStatus: "cancelled" }));

    assert.equal(
      await transitionPendingOrderPayment("MB-CB-1", { paymentStatus: "paid", orderStatus: "received" }),
      false
    );
    assert.equal(
      await transitionPendingOrderPayment("MB-CB-2", { paymentStatus: "paid", orderStatus: "received" }),
      false
    );

    const refunded = await findOrderByNumber("MB-CB-1");
    assert.equal(refunded?.paymentStatus, "refunded");
    assert.equal(refunded?.orderStatus, "cancelled");
    assert.equal(refunded?.refundAmount, 1200);
    const failed = await findOrderByNumber("MB-CB-2");
    assert.equal(failed?.paymentStatus, "failed");
  });
});

test("Callbacks: a pending order moves to paid exactly once", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-CB-3", { paymentStatus: "pending" }));
    assert.equal(await transitionPendingOrderPayment("MB-CB-3", { paymentStatus: "paid", orderStatus: "received" }), true);
    assert.equal(await transitionPendingOrderPayment("MB-CB-3", { paymentStatus: "paid", orderStatus: "received" }), false);
  });
});

test("Callbacks: PayTR's hyphen-free merchant_oid finds the order, and the payment is written under the stored order number", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-2026-CBOID1", { paymentStatus: "pending" }));
    // PayTR echoes merchant_oid without hyphens, so the raw value matches no row and the write must use the stored number.
    const merchantOid = formatPaytrMerchantOid("MB-2026-CBOID1");
    const existing = await findOrderByNumber(merchantOid);
    assert.equal(existing?.orderNumber, "MB-2026-CBOID1");
    assert.equal(await transitionPendingOrderPayment(merchantOid, { paymentStatus: "paid", orderStatus: "received" }), false);
    assert.equal(
      await transitionPendingOrderPayment(existing!.orderNumber, { paymentStatus: "paid", orderStatus: "received" }),
      true
    );
    assert.equal((await findOrderByNumber("MB-2026-CBOID1"))?.paymentStatus, "paid");
  });
});

test("Callbacks: repeated notifications for the same anomaly are stored once", async () => {
  await withTestDb(async (db) => {
    const entry = { kind: "callback_unknown_order" as const, merchantOid: "MB-X-1", status: "success", totalAmount: "120000", paymentAmount: "120000" };
    await recordPaymentAudit(entry);
    await recordPaymentAudit(entry);
    const row = await db.prepare("SELECT COUNT(*) AS n FROM payment_audit WHERE merchant_oid = ?").bind("MB-X-1").first<{ n: number }>();
    assert.equal(Number(row?.n), 1);
  });
});

test("Stock: an insufficient line is flagged and not clamped to zero; the other lines still deduct once", async () => {
  await withTestDb(async (db) => {
    await persistProductsCatalog(
      [
        {
          id: "prod-1",
          boutiqueId: "b_misbetyy",
          title: "Krem İpek Elbise",
          slug: "krem-ipek-elbise",
          description: "Test",
          price: 1500,
          category: "Elbise",
          sizes: ["36", "38"],
          colors: ["Krem"],
          inStock: true,
          colorVariants: [{ color: "Krem", sizes: ["36", "38"], sizeStocks: { "36": 1, "38": 5 } }],
        },
      ],
      true
    );

    const order = makeOrder("MB-STOCK-1", {
      stockDeducted: false,
      items: [
        { id: "i1", orderId: "o", productId: "prod-1", productTitle: "Krem İpek Elbise", size: "36", color: "Krem", unitPrice: 1200, quantity: 2, subtotal: 2400 },
        { id: "i2", orderId: "o", productId: "prod-1", productTitle: "Krem İpek Elbise", size: "38", color: "Krem", unitPrice: 1200, quantity: 1, subtotal: 1200 },
      ],
    });
    await saveOrderRecord(order);

    const first = await deductStockForOrder(order);
    assert.equal(first.stockDeducted, true);
    const second = await deductStockForOrder({ ...order, stockDeducted: false });
    assert.equal(second.stockDeducted, true);

    const catalog = await loadCurrentProductsCatalog();
    const variant = catalog.find((p) => p.id === "prod-1")!.colorVariants![0];
    assert.equal(variant.sizeStocks!["36"], 1, "size 36 must not be clamped to 0 by a 2-unit order");
    assert.equal(variant.sizeStocks!["38"], 4, "size 38 deducts exactly once");

    const shortfalls = await db
      .prepare("SELECT COUNT(*) AS n FROM payment_audit WHERE kind = 'stock_shortfall' AND merchant_oid = ?")
      .bind("MB-STOCK-1")
      .first<{ n: number }>();
    assert.equal(Number(shortfalls?.n), 1);

    const stored = await findOrderByNumber("MB-STOCK-1");
    assert.equal(stored?.stockDeducted, true);
  });
});

test("Stock: restocking a returned item puts its units back on the tracked variant", async () => {
  await withTestDb(async () => {
    await persistProductsCatalog(
      [
        {
          id: "prod-1",
          boutiqueId: "b_misbetyy",
          title: "Krem İpek Elbise",
          slug: "krem-ipek-elbise",
          description: "Test",
          price: 1500,
          category: "Elbise",
          sizes: ["38"],
          colors: ["Krem"],
          inStock: true,
          colorVariants: [{ color: "Krem", sizes: ["38"], sizeStocks: { "38": 0 } }],
        },
      ],
      true
    );
    const order = makeOrder("MB-RESTOCK-1", {
      items: [{ id: "r1", orderId: "o", productId: "prod-1", productTitle: "Krem İpek Elbise", size: "38", color: "Krem", unitPrice: 1200, quantity: 2, subtotal: 2400 }],
    });
    await restockOrderItems(order, ["r1"]);
    const catalog = await loadCurrentProductsCatalog();
    const product = catalog.find((p) => p.id === "prod-1")!;
    assert.equal(product.colorVariants![0].sizeStocks!["38"], 2);
    assert.equal(product.inStock, true, "a restocked product becomes sellable again");
  });
});

test("Refunds: only one refund can be pending per order, and a failed attempt releases the claim", async () => {
  await withTestDb(async () => {
    const first = await claimPaytrRefund("MB-REF-1", 100);
    assert.ok(first);
    assert.equal(await claimPaytrRefund("MB-REF-1", 100), null);
    await settlePaytrRefund(first!, "failed");
    assert.ok(await claimPaytrRefund("MB-REF-1", 100));
  });
});

test("Refunds: a refund write is refused when the refunded amount changed since it was calculated", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-REF-2", { totalAmount: 1200 }));
    const patch = {
      orderStatus: "received" as const,
      refundAmount: 500,
      refundedAt: new Date().toISOString(),
      refundReason: "test",
      paytrReferenceNo: "REF-1",
      stockDeducted: true,
    };
    assert.equal(await applyRefundOutcome("MB-REF-2", 0, patch), true);
    // A second write that still assumes nothing was refunded must not overwrite the ledger.
    assert.equal(await applyRefundOutcome("MB-REF-2", 0, { ...patch, refundAmount: 1200 }), false);
    const stored = await findOrderByNumber("MB-REF-2");
    assert.equal(stored?.paymentStatus, "refunded");
    assert.equal(stored?.refundAmount, 500, "the stale write must not overwrite the recorded refund");
  });
});

test("Coupons: redemptions count paid and refunded orders for the code, and split out the customer", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-CP-1", { couponCode: "WELCOME", customerEmail: "a@example.com", paymentStatus: "paid" }));
    await saveOrderRecord(makeOrder("MB-CP-2", { couponCode: "WELCOME", customerEmail: "b@example.com", paymentStatus: "refunded", orderStatus: "cancelled", refundAmount: 1200 }));
    await saveOrderRecord(makeOrder("MB-CP-3", { couponCode: "WELCOME", customerEmail: "a@example.com", paymentStatus: "pending" }));

    const usage = await countCouponRedemptions("welcome", { email: "A@example.com" });
    assert.deepEqual(usage, { total: 2, forCustomer: 1 });
  });
});
