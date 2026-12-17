/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { runWithWorkerContext, resolvePiiEncryptionSecret, setTestD1Database } from "../src/lib/runtime-env.ts";
import { createCheckoutTicket, verifyCheckoutTicket } from "../src/lib/checkout-ticket.ts";
import { isSafeImageUrl } from "../src/lib/security.ts";
import { buildContentSecurityPolicy } from "../src/lib/security-headers.ts";
import { isCrossOriginMutation } from "../src/lib/request-origin.ts";
import { snapshotToSql } from "../src/lib/d1/backup-snapshot.ts";
import { ProductionMailer } from "../src/lib/auth/mailer.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { CapturingMailer, MemoryAuthStore } from "./helpers/memory-store.ts";
import {
  applyRefundOutcome,
  applyStockReservationsToCatalog,
  claimPaytrRefund,
  countCouponRedemptions,
  listPendingPaytrRefunds,
  loadActiveStockReservations,
  loadCurrentProductsCatalog,
  persistProductsCatalog,
  reserveCheckoutHold,
  restockOrderItems,
  saveBoutiqueSettings,
  insertNewOrderRecord,
} from "../src/lib/order-store.ts";
import { findInvalidCouponSettings, verifyCartPrices, STANDARD_SHIPPING_FEE } from "../src/lib/payment-service.ts";
import type { Order } from "../src/types/index.ts";

test("Checkout ticket: signs order number + amount + coupon and rejects tampering or expiry", () => {
  const secret = "checkout-ticket-secret-must-be-32ch!";
  const now = 1_700_000_000_000;
  const orderNumber = "MB-2026-AABBCCDD11223344";
  const token = createCheckoutTicket(
    { orderNumber, totalKurus: 125000, couponCode: "HOSGELDIN10" },
    secret,
    now
  );

  const verified = verifyCheckoutTicket(token, secret, now + 60_000);
  assert.deepEqual(verified?.orderNumber, orderNumber);
  assert.equal(verified?.totalKurus, 125000);
  assert.equal(verified?.couponCode, "HOSGELDIN10");

  assert.equal(verifyCheckoutTicket(token.slice(0, -4) + "AAAA", secret, now + 60_000), null);
  assert.equal(verifyCheckoutTicket(token, secret, now + 21 * 60 * 1000), null);
});

test("Stock & coupon holds: prevents concurrent oversell and tracks per-phone coupon redemptions", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const product = {
      id: "dress-hold-1",
      boutiqueId: "b_misbetyy",
      title: "İpek Elbise",
      slug: "ipek-elbise",
      description: "Test",
      price: 1000,
      category: "Elbise",
      sizes: ["S", "M"],
      colors: ["Siyah"],
      colorVariants: [{ color: "Siyah", sizes: ["S", "M"], sizeStocks: { S: 1, M: 2 } }],
      inStock: true,
    };
    await persistProductsCatalog([product], true);
    const coupon = { code: "TEK1", type: "percent" as const, value: 10, maxUses: 1, perCustomer: 1, active: true };
    await saveBoutiqueSettings({ coupons: [coupon] } as never, true);

    const hold1 = await reserveCheckoutHold({
      orderNumber: "MB-2026-HOLD1",
      items: [{ productId: "dress-hold-1", title: "İpek Elbise", size: "S", color: "Siyah", quantity: 1 }],
      catalog: [product],
      coupon,
      email: "guest1@example.com",
      phone: "05321112233",
    });
    assert.equal(hold1.ok, true);

    const hold2 = await reserveCheckoutHold({
      orderNumber: "MB-2026-HOLD2",
      items: [{ productId: "dress-hold-1", title: "İpek Elbise", size: "S", color: "Siyah", quantity: 1 }],
      catalog: [product],
      email: "guest2@example.com",
      phone: "05329998877",
    });
    assert.equal(hold2.ok, false);

    const active = await loadActiveStockReservations("MB-2026-OTHER");
    const adjusted = applyStockReservationsToCatalog([product], active);
    assert.equal(adjusted[0].colorVariants?.[0].sizeStocks?.S, 0);

    const usageByPhone = await countCouponRedemptions("TEK1", { phone: "+90 532 111 22 33" });
    assert.equal(usageByPhone.total, 1);
    assert.equal(usageByPhone.forCustomer, 1);

    const order: Order = {
      id: "ord-hold-1",
      orderNumber: "MB-2026-HOLD1",
      boutiqueId: "b_misbetyy",
      customerName: "Ada Test",
      customerEmail: "guest1@example.com",
      customerPhone: "05321112233",
      shippingAddress: "Konya",
      shippingCity: "Konya",
      shippingDistrict: "Karatay",
      paymentMethod: "credit_card",
      paymentStatus: "paid",
      orderStatus: "received",
      totalAmount: 900,
      shippingFee: 0,
      discountAmount: 100,
      couponCode: "TEK1",
      stockDeducted: true,
      items: [
        {
          id: "item-hold-1",
          orderId: "ord-hold-1",
          productId: "dress-hold-1",
          productTitle: "İpek Elbise",
          size: "S",
          color: "Siyah",
          unitPrice: 1000,
          quantity: 1,
          subtotal: 1000,
        },
      ],
      createdAt: new Date().toISOString(),
    };
    await insertNewOrderRecord(order);
    await assert.rejects(() => insertNewOrderRecord(order), /DUPLICATE_ORDER_NUMBER/);

    await restockOrderItems(order);
    const catalogAfter1 = await loadCurrentProductsCatalog();
    assert.equal(catalogAfter1[0].colorVariants?.[0].sizeStocks?.S, 2);
    await restockOrderItems(order);
    const catalogAfter2 = await loadCurrentProductsCatalog();
    assert.equal(catalogAfter2[0].colorVariants?.[0].sizeStocks?.S, 2);

    const claimId = await claimPaytrRefund("MB-2026-HOLD1", 900);
    assert.ok(claimId);
    const applied = await applyRefundOutcome(
      "MB-2026-HOLD1",
      0,
      {
        orderStatus: "cancelled",
        refundAmount: 900,
        refundedAt: new Date().toISOString(),
        refundReason: "Test iade",
        paytrReferenceNo: "ref-1",
        stockDeducted: false,
      },
      claimId
    );
    assert.equal(applied, true);
    const pendingClaims = await listPendingPaytrRefunds();
    assert.equal(pendingClaims[0]?.appliedToOrder, true);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("Coupon & cart validation: rejects invalid coupons, invalid colors/sizes, and float drift", () => {
  assert.ok(findInvalidCouponSettings([{ code: "BAD", type: "percent", value: 150, active: true }]));
  assert.ok(findInvalidCouponSettings([
    { code: "DUP", type: "fixed", value: 100, active: true },
    { code: "dup", type: "fixed", value: 50, active: true },
  ]));
  assert.equal(findInvalidCouponSettings([{ code: "OK10", type: "percent", value: 10, minOrderAmount: 100, active: true }]), null);

  const catalog = [
    {
      id: "p1",
      boutiqueId: "b_misbetyy",
      title: "Trenchcoat",
      slug: "trench",
      description: "",
      price: 100.555,
      category: "Dış Giyim",
      sizes: ["S", "M"],
      colors: ["Bej"],
      inStock: true,
    },
    {
      id: "p-free",
      boutiqueId: "b_misbetyy",
      title: "Deneme Test Ürünü",
      slug: "deneme-test-urunu",
      description: "",
      price: 1,
      category: "Elbise",
      sizes: ["Standart"],
      colors: ["Siyah"],
      freeShipping: true,
      inStock: true,
    },
  ];
  assert.equal(verifyCartPrices([{ productId: "p1", title: "Trenchcoat", size: "XXL", color: "Bej", price: 100, quantity: 1 }], catalog).valid, false);
  assert.equal(verifyCartPrices([{ productId: "p1", title: "Trenchcoat", size: "S", color: "Mor", price: 100, quantity: 1 }], catalog).valid, false);

  const freeOnly = verifyCartPrices([{ productId: "p-free", title: "Deneme Test Ürünü", size: "Standart", color: "Siyah", price: 1, quantity: 1 }], catalog);
  assert.equal(freeOnly.valid, true);
  assert.equal(freeOnly.summary?.shippingFee, 0);
  assert.equal(freeOnly.summary?.totalAmount, 1);

  const mixed = verifyCartPrices([
    { productId: "p-free", title: "Deneme Test Ürünü", size: "Standart", color: "Siyah", price: 1, quantity: 1 },
    { productId: "p1", title: "Trenchcoat", size: "S", color: "Bej", price: 100.555, quantity: 1 },
  ], catalog);
  assert.equal(mixed.valid, true);
  assert.equal(mixed.summary?.shippingFee, STANDARD_SHIPPING_FEE);
});

test("Pre-hijacking defense: late signup overwrites unverified OTP pending credentials on verification", async () => {
  let now = 1_700_000_000_000;
  const store = new MemoryAuthStore(() => now);
  const mailer = new CapturingMailer();
  const service = createAuthService({
    store,
    mailer,
    masterSecret: "customer-master-secret-at-least-32-chars!!",
    piiSecret: "customer-pii-secret-at-least-32-chars!!!!",
    now: () => now,
    requireCaptcha: false,
  });

  await service.register({
    fullName: "Attacker",
    email: "victim@example.com",
    password: "AttackerPass123",
    passwordConfirm: "AttackerPass123",
    ip: "1.1.1.1",
  });

  // Cooldown passes, real owner registers with their own password
  now += 90_000;
  await service.register({
    fullName: "Real Victim",
    email: "victim@example.com",
    password: "VictimRealPass123",
    passwordConfirm: "VictimRealPass123",
    ip: "2.2.2.2",
  });

  const code = mailer.lastCode("victim@example.com");
  const verified = await service.verifyEmail({ email: "victim@example.com", code, ip: "2.2.2.2" });
  assert.equal(verified.status, 200);

  const attackerLogin = await service.login({ email: "victim@example.com", password: "AttackerPass123", ip: "1.1.1.1" });
  assert.equal(attackerLogin.status, 401);

  const victimLogin = await service.login({ email: "victim@example.com", password: "VictimRealPass123", ip: "2.2.2.2" });
  assert.equal(victimLogin.status, 200);
});

test("CSP, Origin guard, Image URLs, Mailer CRLF, Backup identifiers & Production PII key", async () => {
  const cspHome = buildContentSecurityPolicy("/", ["'sha256-test123'"]);
  assert.equal(cspHome.includes("script-src 'self' 'unsafe-inline'"), false);
  assert.ok(cspHome.includes("script-src 'self' 'sha256-test123'"));
  assert.ok(cspHome.includes("frame-ancestors 'self'"));

  const cspAdmin = buildContentSecurityPolicy("/yonetici-masasi-mb2026", ["'sha256-admin'"]);
  assert.ok(cspAdmin.includes("frame-ancestors 'none'"));

  const cspCheckout = buildContentSecurityPolicy("/checkout", ["'sha256-checkout'"]);
  assert.ok(cspCheckout.includes("frame-src 'self' https:"));
  // Client-side navigation keeps the first page's CSP, so the storefront must allow 3D Secure frames too.
  assert.ok(cspHome.includes("frame-src 'self' https:"));

  const crossPost = new Request("https://missbetyy.com/api/orders", {
    method: "POST",
    headers: { Origin: "https://evil.example" },
  });
  assert.equal(isCrossOriginMutation(crossPost), true);

  assert.equal(isSafeImageUrl("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(isSafeImageUrl("data:image/png;base64,iVBORw0KGgo="), true);

  assert.throws(
    () =>
      snapshotToSql({
        version: 1,
        createdAt: "2026-01-01T00:00:00Z",
        tables: { orders: [{ "id); DROP TABLE orders;--": "1" }] },
      }),
    /INVALID_SQL_IDENTIFIER/
  );

  const mailer = new ProductionMailer();
  await assert.rejects(
    () => mailer.send({ to: "a@b.com\r\nBcc: evil@x.com", subject: "Hi", text: "Hi", html: "Hi" }),
    /INVALID_EMAIL_HEADER/
  );

  await assert.rejects(
    () =>
      runWithWorkerContext(
        {
          NODE_ENV: "production",
          CUSTOMER_SESSION_SECRET: "customer-master-secret-at-least-32-chars!!",
        },
        async () => {
          resolvePiiEncryptionSecret();
        }
      ),
    /MISSING_OR_WEAK_SECRET:PII_ENCRYPTION_KEY/
  );
});
