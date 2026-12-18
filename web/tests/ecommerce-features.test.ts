/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTANCE_SALES_CONSENT_VERSION } from "../src/lib/distance-sales-consent.ts";
import { decryptSensitiveField, encryptSensitiveField } from "../src/lib/auth/crypto.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { CapturingMailer, MemoryAuthStore } from "./helpers/memory-store.ts";
import { DEFAULT_BOUTIQUE_SETTINGS } from "../src/lib/store-service.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import {
  buildPaytrBasketBase64,
  validateAndApplyCoupon,
  verifyCartPrices,
} from "../src/lib/payment-service.ts";
import { applyStockDeduction } from "../src/lib/order-store.ts";
import {
  orderConfirmationEmail,
  orderRefundedEmail,
  orderShippedEmail,
} from "../src/lib/auth/email-templates.ts";
import type { CartItem, Order } from "../src/types/index.ts";

const TEST_SECRET = "test-master-secret-at-least-32-chars-long-2026";

function makeTestCatalog(): StoreProduct[] {
  return [
    {
      id: "dress-black-38",
      boutiqueId: "b_misbetyy",
      title: "Siyah Midi Elbise",
      slug: "siyah-midi-elbise",
      description: "Test elbise",
      price: 1200,
      discountPrice: 1000,
      category: "Elbise",
      sizes: ["36", "38", "40"],
      colors: ["Siyah"],
      imageUrl: "/products/test-dress.jpg",
      inStock: true,
      isFeatured: false,
      colorVariants: [
        {
          color: "Siyah",
          sizes: ["36", "38", "40"],
          sizeStocks: { "36": 2, "38": 1, "40": 3 },
        },
      ],
    },
    {
      id: "blouse-single",
      boutiqueId: "b_misbetyy",
      title: "İpek Bluz",
      slug: "ipek-bluz",
      description: "Test bluz",
      price: 333.33,
      category: "Gömlek & Tunik",
      sizes: ["S", "M"],
      colors: ["Ekru"],
      imageUrl: "/products/test-blouse.jpg",
      inStock: true,
      isFeatured: false,
      sizeStocks: { S: 5, M: 0 },
    },
  ];
}

test("TCKN Encryption: AES-256-GCM encrypts at rest and decrypts only with matching master secret", () => {
  const tckn = "12345678901";
  const encrypted = encryptSensitiveField(tckn, TEST_SECRET);

  assert.ok(encrypted.startsWith("enc:v1:"));
  assert.ok(!encrypted.includes(tckn));
  assert.equal(decryptSensitiveField(encrypted, TEST_SECRET), tckn);
  assert.equal(decryptSensitiveField(encrypted, "wrong-secret-key-should-fail-000000"), "");
});

test("TCKN & KVKK Beni Unut: saveAddress omits plaintext TCKN in store and deleteAccount anonymizes profile", async () => {
  const now = () => 1_700_000_000_000;
  const store = new MemoryAuthStore(now);
  const mailer = new CapturingMailer();
  let callbackCustomerId = "";
  let callbackEmail = "";

  const auth = createAuthService({
    store,
    mailer,
    masterSecret: TEST_SECRET,
    requireCaptcha: false,
    autoVerifyOnRegister: true,
    now,
    onAccountAnonymized: async (customerId, email) => {
      callbackCustomerId = customerId;
      callbackEmail = email;
    },
  });

  const reg = await auth.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: "Password123!",
    passwordConfirm: "Password123!",
    ip: "1.2.3.4",
  });
  assert.equal(reg.status, 200);
  const sessionToken = reg.session!.token;

  const addrRes = await auth.saveAddress(sessionToken, {
    fullName: "Ayşe Yılmaz",
    phone: "0532 111 22 33",
    identityNumber: "10987654321",
    city: "Konya",
    district: "Karatay",
    address: "Mevlana Cad. No:12",
  });
  assert.equal(addrRes.status, 200);

  // Stored customer record must NOT contain plaintext TCKN
  const storedRecord = await store.findCustomerByEmail("ayse@example.com");
  assert.ok(storedRecord);
  const storedAddr = storedRecord.savedAddresses[0];
  assert.equal(storedAddr.identityNumber, undefined);
  assert.ok(storedAddr.encryptedIdentityNumber?.startsWith("enc:v1:"));

  // Authenticated DTO shows only the masked TCKN, never the full value
  const meBefore = await auth.me(sessionToken);
  assert.equal(meBefore.status, 200);
  assert.equal((meBefore.body.customer as any).savedAddresses[0].identityNumber, "109******21");
  assert.ok(!JSON.stringify(meBefore.body).includes("10987654321"));

  // Wrong password must fail
  const wrongDelete = await auth.deleteAccount(sessionToken, {
    password: "WrongPassword!",
    ip: "1.2.3.4",
  });
  assert.equal(wrongDelete.status, 401);

  // Correct password anonymizes customer & revokes session
  const deleted = await auth.deleteAccount(sessionToken, {
    password: "Password123!",
    ip: "1.2.3.4",
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.clearSession, true);
  assert.equal(callbackEmail, "ayse@example.com");
  assert.equal(callbackCustomerId, storedRecord.id);
  assert.equal(await store.findCustomerByEmail("ayse@example.com"), null);

  const meAfter = await auth.me(sessionToken);
  assert.equal(meAfter.status, 401);
});

test("Coupons & PayTR Basket: BETTY10 & ILKSIPARIS calculate discounts and exact kurus basket rows", () => {
  const coupons = DEFAULT_BOUTIQUE_SETTINGS.coupons || [];
  const catalog = makeTestCatalog();

  // BETTY10 = 10% off
  const res10 = validateAndApplyCoupon(1000, "betty10", coupons, true);
  assert.equal(res10.valid, true);
  assert.equal(res10.couponCode, "BETTY10");
  assert.equal(res10.discountAmount, 100);

  // ILKSIPARIS = 100 TL min 500 TL first order only
  const firstBlocked = validateAndApplyCoupon(600, "ILKSIPARIS", coupons, true);
  assert.equal(firstBlocked.valid, false);
  const minBlocked = validateAndApplyCoupon(400, "ILKSIPARIS", coupons, false);
  assert.equal(minBlocked.valid, false);
  const validFirst = validateAndApplyCoupon(600, "ILKSIPARIS", coupons, false);
  assert.equal(validFirst.valid, true);
  assert.equal(validFirst.discountAmount, 100);

  // Odd kurus split test on multi-quantity basket with BETTY10
  const cart: CartItem[] = [
    {
      id: "blouse-single-S-Ekru",
      productId: "blouse-single",
      title: "İpek Bluz",
      slug: "ipek-bluz",
      price: 333.33,
      size: "S",
      color: "Ekru",
      quantity: 3,
    },
  ];
  const verified = verifyCartPrices(cart, catalog, {
    couponCode: "BETTY10",
    coupons,
    hasPreviousOrders: false,
    freeShippingThreshold: 1000,
  });
  assert.equal(verified.valid, true);
  assert.ok(verified.summary);

  const basketB64 = buildPaytrBasketBase64(verified.summary);
  const rows = JSON.parse(Buffer.from(basketB64, "base64").toString("utf8")) as Array<[string, string, number]>;
  const basketTotalKurus = rows.reduce(
    (sum, [, priceStr, qty]) => sum + Math.round(parseFloat(priceStr) * 100) * qty,
    0
  );
  assert.equal(basketTotalKurus, Math.round(verified.summary.totalAmount * 100));
});

test("Stock Depletion: verifyCartPrices checks variant stock and applyStockDeduction sets inStock false at zero", () => {
  const catalog = makeTestCatalog();
  catalog[1].sizeStocks = { S: 1, M: 0 };

  // Out of stock variant size M (stock = 0)
  const outRes = verifyCartPrices(
    [{ id: "2", productId: "blouse-single", title: "İpek Bluz", slug: "ipek-bluz", price: 333.33, size: "M", color: "Ekru", quantity: 1 }],
    catalog
  );
  assert.equal(outRes.valid, false);

  // Over-quantity request on 38/Siyah (stock = 1, qty = 2)
  const overRes = verifyCartPrices(
    [{ id: "1", productId: "dress-black-38", title: "Siyah Midi Elbise", slug: "siyah-midi-elbise", price: 1000, size: "38", color: "Siyah", quantity: 2 }],
    catalog
  );
  assert.equal(overRes.valid, false);

  // Deduct last blouse size S => total sizeStocks hits 0 => inStock becomes false
  const { products: afterBlouse, changed } = applyStockDeduction(catalog, {
    items: [
      {
        id: "item-1",
        orderId: "ord-1",
        productId: "blouse-single",
        productTitle: "İpek Bluz",
        size: "S",
        color: "Ekru",
        unitPrice: 333.33,
        quantity: 1,
        subtotal: 333.33,
      },
    ],
  });
  assert.equal(changed, true);
  const updatedBlouse = afterBlouse.find((p) => p.id === "blouse-single")!;
  assert.equal(updatedBlouse.sizeStocks?.S, 0);
  assert.equal(updatedBlouse.inStock, false);

  // Deduct 38 Siyah dress (stock 1 -> 0) while 36/40 stay positive => dress remains inStock true, 38 sizeStock becomes 0
  const { products: afterDress } = applyStockDeduction(catalog, {
    items: [
      {
        id: "item-2",
        orderId: "ord-2",
        productId: "dress-black-38",
        productTitle: "Siyah Midi Elbise",
        size: "38",
        color: "Siyah",
        unitPrice: 1000,
        quantity: 1,
        subtotal: 1000,
      },
    ],
  });
  const updatedDress = afterDress.find((p) => p.id === "dress-black-38")!;
  assert.equal(updatedDress.colorVariants?.[0].sizeStocks?.["38"], 0);
  assert.equal(updatedDress.inStock, true);
});

test("Transactional Emails: confirmation, shipped, and refund emails format required details", () => {
  const sampleOrder: Order = {
    id: "ord-99",
    orderNumber: "MB-2026-9999",
    boutiqueId: "b_misbetyy",
    customerName: "Zeynep Demir",
    customerEmail: "zeynep@example.com",
    customerPhone: "0532 000 11 22",
    shippingAddress: "Zafer Meydanı No:5",
    shippingCity: "Konya",
    shippingDistrict: "Selçuklu",
    paymentMethod: "credit_card",
    paymentStatus: "paid",
    orderStatus: "shipped",
    totalAmount: 900,
    shippingFee: 0,
    discountAmount: 100,
    couponCode: "BETTY10",
    trackingNumber: "ARAS12345678",
    refundAmount: 900,
    refundReason: "Beden Uymadı",
    paytrReferenceNo: "PAYTR-REF-77",
    createdAt: new Date().toISOString(),
    items: [
      {
        id: "item-99",
        orderId: "ord-99",
        productId: "dress-black-38",
        productTitle: "Siyah Midi Elbise",
        size: "38",
        color: "Siyah",
        unitPrice: 1000,
        quantity: 1,
        subtotal: 1000,
        imageUrl: "/products/test-dress.jpg",
      },
    ],
  };

  const confirm = orderConfirmationEmail(sampleOrder);
  assert.ok(confirm);
  assert.ok(confirm.subject.includes("Siparişiniz Alındı"));
  assert.ok(confirm.html.includes("https://missbetyy.com/products/test-dress.jpg"));
  assert.ok(confirm.html.includes("Zafer Meydanı No:5"));
  assert.ok(confirm.html.includes("BETTY10"));
  // Durable-medium copy of the accepted contracts, with the accepted text version.
  for (const path of ["mesafeli-satis-sozlesmesi", "on-bilgilendirme-formu", "iade-ve-iptal-kosullari"]) {
    assert.ok(confirm.html.includes(`https://missbetyy.com/sozlesmeler/${path}`));
    assert.ok(confirm.text.includes(`https://missbetyy.com/sozlesmeler/${path}`));
  }
  assert.ok(confirm.text.includes(DISTANCE_SALES_CONSENT_VERSION));

  const shipped = orderShippedEmail(sampleOrder);
  assert.ok(shipped);
  assert.ok(shipped.subject.includes("Kargoya Verildi"));
  assert.ok(shipped.html.includes("ARAS12345678"));

  const refunded = orderRefundedEmail(sampleOrder);
  assert.ok(refunded);
  assert.ok(refunded.subject.includes("İadeniz Onaylandı"));
  assert.ok(refunded.html.includes("PAYTR-REF-77"));
  assert.ok(refunded.html.includes("900,00 TL"));
});
