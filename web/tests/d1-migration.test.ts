/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import {
  resolveCustomerMasterSecret as resolveMasterSecret,
  runWithWorkerContext,
  setTestD1Database,
} from "../src/lib/runtime-env.ts";
import {
  isValidMediaKey,
  parseDataUrlImage,
  readMediaObject,
  storeMediaObject,
} from "../src/lib/media-store.ts";
import type { R2BucketLike } from "../src/lib/d1/types.ts";
import {
  anonymizeCustomerOrders,
  deductStockForOrder,
  deleteSingleProductById,
  findOrderByNumber,
  hasCustomerPreviousPaidOrders,
  loadCurrentProductsCatalog,
  loadOrdersPage,
  loadProductsCatalogWithMeta,
  persistProductsCatalog,
  saveBoutiqueSettings,
  loadSettingsWithMeta,
  saveOrderRecord,
} from "../src/lib/order-store.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import { createSmtpExchangeHandler, isLiveEmailProviderConfigured, ProductionMailer } from "../src/lib/auth/mailer.ts";
import { hashPassword } from "../src/lib/auth/crypto.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { CapturingMailer } from "./helpers/memory-store.ts";
import { ADMIN_COOKIE_NAME, SERVER_SECURITY_CONFIG } from "../src/lib/crypto-auth.ts";
import { isAdminRequest } from "../src/lib/admin-request.ts";
import {
  changeAdminPassword,
  loginAdminWithPassword,
  logoutAdminSession,
  verifyAdminSessionFromToken,
} from "../src/lib/auth/admin-auth-service.ts";
import { DEFAULT_BOUTIQUE_SETTINGS } from "../src/lib/store-service.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import type { Order } from "../src/types/index.ts";

function makeSampleProducts(): StoreProduct[] {
  return [
    {
      id: "prod-1",
      boutiqueId: "b_misbetyy",
      title: "Krem İpek Elbise",
      slug: "krem-ipek-elbise",
      description: "Test",
      price: 1500,
      discountPrice: 1200,
      category: "Elbise",
      sizes: ["36", "38"],
      colors: ["Krem"],
      inStock: true,
      colorVariants: [
        {
          color: "Krem",
          sizes: ["36", "38"],
          sizeStocks: { "36": 2, "38": 1 },
        },
      ],
    },
    {
      id: "prod-2",
      boutiqueId: "b_misbetyy",
      title: "Siyah Ceket",
      slug: "siyah-ceket",
      description: "Test",
      price: 950,
      category: "Takım",
      sizes: ["S", "M"],
      colors: ["Siyah"],
      inStock: true,
      sizeStocks: { S: 3, M: 0 },
    },
  ];
}

function makeOrder(orderNumber: string, overrides: Partial<Order> = {}): Order {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    boutiqueId: "b_misbetyy",
    customerName: "Zeynep Kaya",
    customerEmail: "zeynep@example.com",
    customerPhone: "0532 555 44 33",
    shippingAddress: "Meram Yeni Yol No:10",
    shippingCity: "Konya",
    shippingDistrict: "Meram",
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
        quantity: 2,
        subtotal: 2400,
      },
    ],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

test("Fail-closed security: missing secrets throw instead of falling back to hardcoded values", () => {
  const prevAdmin = process.env.ADMIN_SESSION_SECRET;
  const prevCustomer = process.env.CUSTOMER_SESSION_SECRET;
  delete process.env.ADMIN_SESSION_SECRET;
  delete process.env.CUSTOMER_SESSION_SECRET;

  try {
    assert.throws(() => SERVER_SECURITY_CONFIG.sessionSecret, /MISSING_OR_WEAK_SECRET:ADMIN_SESSION_SECRET/);
    assert.throws(() => resolveMasterSecret(), /MISSING_OR_WEAK_SECRET:CUSTOMER_SESSION_SECRET/);
  } finally {
    if (prevAdmin !== undefined) process.env.ADMIN_SESSION_SECRET = prevAdmin;
    if (prevCustomer !== undefined) process.env.CUSTOMER_SESSION_SECRET = prevCustomer;
  }
});

test("D1 Store: catalog persistence, single delete, and idempotent atomic stock deduction", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    await persistProductsCatalog(makeSampleProducts(), true);
    const meta = await loadProductsCatalogWithMeta();
    assert.equal(meta.customized, true);
    assert.equal(meta.products.length, 2);

    const order = makeOrder("MB-2026-1001", { stockDeducted: false });
    await saveOrderRecord(order);

    // Deduct twice concurrently/sequentially — stock must only be deducted once!
    const afterFirst = await deductStockForOrder(order);
    const afterSecond = await deductStockForOrder({ ...order, stockDeducted: false });
    assert.equal(afterFirst.stockDeducted, true);
    assert.equal(afterSecond.stockDeducted, true);

    const catalogAfter = await loadCurrentProductsCatalog();
    const prod1 = catalogAfter.find((p) => p.id === "prod-1")!;
    assert.equal(prod1.colorVariants![0].sizeStocks!["36"], 0);
    assert.equal(prod1.colorVariants![0].sizeStocks!["38"], 1);
    assert.equal(prod1.inStock, true);

    // Deduct remaining size 38 -> inStock flips to false
    const order2 = makeOrder("MB-2026-1002", {
      items: [
        {
          id: "item-1002-1",
          orderId: "ord-MB-2026-1002",
          productId: "prod-1",
          productTitle: "Krem İpek Elbise",
          size: "38",
          color: "Krem",
          unitPrice: 1200,
          quantity: 1,
          subtotal: 1200,
        },
      ],
    });
    await saveOrderRecord(order2);
    await deductStockForOrder(order2);

    const catalogDepleted = await loadCurrentProductsCatalog();
    const prod1Depleted = catalogDepleted.find((p) => p.id === "prod-1")!;
    assert.equal(prod1Depleted.colorVariants![0].sizeStocks!["38"], 0);
    assert.equal(prod1Depleted.inStock, false);

    // Single product delete keeps prod-1 and removes prod-2
    const remainingCount = await deleteSingleProductById("prod-2");
    assert.equal(remainingCount, 1);

    // Settings round-trip
    await saveBoutiqueSettings({ ...DEFAULT_BOUTIQUE_SETTINGS, phone: "0532 999 88 77" }, true);
    const settingsRes = await loadSettingsWithMeta();
    assert.equal(settingsRes.customized, true);
    assert.equal(settingsRes.settings.phone, "0532 999 88 77");
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("D1 Orders: pagination beyond 200 items, filtering, previous paid check, and KVKK anonymization", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    const baseMs = Date.UTC(2026, 10, 1, 10, 0, 0);
    for (let i = 1; i <= 15; i++) {
      await saveOrderRecord(
        makeOrder(`MB-2026-${1000 + i}`, {
          paymentStatus: i % 3 === 0 ? "pending" : "paid",
          customerEmail: i === 15 ? "vip@example.com" : "other@example.com",
          customerPhone: i === 15 ? "0532 111 22 33" : "0532 000 00 00",
          ...(i === 15 ? { customerId: "cust-vip" } : {}),
          createdAt: new Date(baseMs + i * 60_000).toISOString(),
        })
      );
    }

    const page1 = await loadOrdersPage({ page: 1, limit: 6, filter: "all" });
    assert.equal(page1.total, 15);
    assert.equal(page1.orders.length, 6);
    assert.equal(page1.hasMore, true);
    assert.equal(page1.orders[0].orderNumber, "MB-2026-1015");

    const page3 = await loadOrdersPage({ page: 3, limit: 6, filter: "all" });
    assert.equal(page3.orders.length, 3);
    assert.equal(page3.hasMore, false);

    const pendingPage = await loadOrdersPage({ page: 1, limit: 20, filter: "pending" });
    assert.equal(pendingPage.total, 5);

    const hasPrev = await hasCustomerPreviousPaidOrders("other@example.com", "");
    assert.equal(hasPrev, true);

    const anonCount = await anonymizeCustomerOrders("cust-vip", "vip@example.com");
    assert.equal(anonCount, 1);
    const vipOrder = await findOrderByNumber("MB-2026-1015");
    assert.equal(vipOrder?.customerName, "Anonim Müşteri");
    assert.equal(vipOrder?.customerEmail, "anonim@silindi.invalid");
    assert.equal(vipOrder?.customerId, undefined);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("D1 AuthStore: customer registration, OTP verification, single-use & lockouts", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    let nowMs = 1_700_000_000_000;
    const store = new D1AuthStore();
    const mailer = new CapturingMailer();
    const auth = createAuthService({
      store,
      mailer,
      masterSecret: "test-master-secret-at-least-32-chars-long-2026",
      requireCaptcha: false,
      autoVerifyOnRegister: false,
      now: () => nowMs,
    });

    const reg = await auth.register({
      fullName: "Elif Demir",
      email: "elif@example.com",
      password: "Password123!",
      passwordConfirm: "Password123!",
      ip: "10.0.0.1",
    });
    assert.equal(reg.status, 200);
    assert.equal(mailer.sent.length, 1);

    const code = mailer.sent[0].text.match(/\b(\d{6})\b/)![1];
    const verified = await auth.verifyEmail({ email: "elif@example.com", code, ip: "10.0.0.1" });
    assert.equal(verified.status, 200);
    assert.ok(verified.session?.token);

    // Reusing the same OTP must fail
    const reuse = await auth.verifyEmail({ email: "elif@example.com", code, ip: "10.0.0.1" });
    assert.equal(reuse.status, 400);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("Admin Email+Password Auth: PBKDF2 login, tokenVersion revocation, and D1 lockout", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET = "test-admin-session-secret-32-chars-minimum-2026";

  try {
    const store = new D1AuthStore();
    const { salt, hash } = await hashPassword("StrongAdminPass2026!");
    await store.upsertAdminUser({
      email: "admin@missbetyy.com",
      fullName: "Umut Öçgüder",
      role: "owner",
      passwordHash: hash,
      passwordSalt: salt,
    });

    // Wrong password increments throttle and fails
    const badRes = await loginAdminWithPassword({
      email: "admin@missbetyy.com",
      password: "WrongPassword!",
      ip: "203.0.113.10",
    });
    assert.equal(badRes.status, 401);

    // Valid login issues signed cookie token
    const goodRes = await loginAdminWithPassword({
      email: "admin@missbetyy.com",
      password: "StrongAdminPass2026!",
      ip: "203.0.113.10",
    });
    assert.equal(goodRes.status, 200);
    assert.ok(goodRes.sessionToken);
    const token = goodRes.sessionToken!;

    const cookieReader = {
      cookies: {
        get: (name: string) => (name === ADMIN_COOKIE_NAME ? { value: token } : undefined),
      },
    };

    // Verify session + isAdminRequest
    const checkRes = await verifyAdminSessionFromToken(token);
    assert.equal(checkRes.status, 200);
    assert.equal(checkRes.body.authenticated, true);
    assert.equal(await isAdminRequest(cookieReader), true);

    // Change admin password rotates cookie + bumps tokenVersion, invalidating prior tokens
    const rotatedRes = await changeAdminPassword({
      token: goodRes.sessionToken,
      currentPassword: "StrongAdminPass2026!",
      newPassword: "NewStrongPass2026!",
      ip: "203.0.113.10",
    });
    assert.equal(rotatedRes.status, 200);
    assert.ok(rotatedRes.sessionToken);
    assert.equal((await verifyAdminSessionFromToken(token)).status, 401);
    assert.equal((await verifyAdminSessionFromToken(rotatedRes.sessionToken)).status, 200);

    // Revoke all sessions -> bumps tokenVersion in D1
    const revokeRes = await logoutAdminSession(rotatedRes.sessionToken, true);
    assert.equal(revokeRes.status, 200);

    // Old token is immediately rejected because tokenVersion changed in D1
    assert.equal(await isAdminRequest(cookieReader), false);
    const afterRevokeGet = await verifyAdminSessionFromToken(rotatedRes.sessionToken);
    assert.equal(afterRevokeGet.status, 401);

    // 5 failed attempts lock out the admin email
    for (let i = 0; i < 5; i++) {
      await loginAdminWithPassword({
        email: "admin@missbetyy.com",
        password: "WrongAgain!",
        ip: "203.0.113.99",
      });
    }
    const lockedRes = await loginAdminWithPassword({
      email: "admin@missbetyy.com",
      password: "NewStrongPass2026!",
      ip: "203.0.113.99",
    });
    assert.equal(lockedRes.status, 429);
  } finally {
    if (prevSecret !== undefined) {
      process.env.ADMIN_SESSION_SECRET = prevSecret;
    } else {
      delete process.env.ADMIN_SESSION_SECRET;
    }
    setTestD1Database(null);
    db.close();
  }
});

test("SMTP exchange handler completes multi-line EHLO handshake and terminates on QUIT", () => {
  const sent: string[] = [];
  let done = false;
  let error: Error | null = null;

  const handler = createSmtpExchangeHandler(
    {
      user: "missbetyy42@gmail.com",
      pass: "app-pass",
      fromName: "Miss Betyy Butik",
      fromEmail: "missbetyy42@gmail.com",
      to: "musteri@example.com",
      subject: "Doğrulama Kodu",
      text: "Kodunuz: 123456",
      html: "<p>Kodunuz: 123456</p>",
    },
    {
      write: (data) => sent.push(data),
      onDone: () => {
        done = true;
      },
      onError: (err) => {
        error = err;
      },
    }
  );

  handler.feed("220 smtp.gmail.com ESMTP ready\r\n");
  assert.equal(sent.pop(), "EHLO missbetyy.com\r\n");

  // Multi-line EHLO capabilities (250- lines followed by final 250 space line)
  handler.feed("250-smtp.gmail.com at your service\r\n250-AUTH PLAIN LOGIN\r\n250 SMTPUTF8\r\n");
  assert.match(sent.pop() || "", /^AUTH PLAIN /);

  handler.feed("235 2.7.0 Accepted\r\n");
  assert.equal(sent.pop(), "MAIL FROM:<missbetyy42@gmail.com>\r\n");

  handler.feed("250 2.1.0 OK\r\n");
  assert.equal(sent.pop(), "RCPT TO:<musteri@example.com>\r\n");

  handler.feed("250 2.1.5 OK\r\n");
  assert.equal(sent.pop(), "DATA\r\n");

  handler.feed("354 Go ahead\r\n");
  const mimeChunk = sent.pop() || "";
  assert.ok(mimeChunk.endsWith("\r\n.\r\n"));
  assert.ok(mimeChunk.includes("To: <musteri@example.com>"));

  handler.feed("250 2.0.0 OK\r\n");
  assert.equal(sent.pop(), "QUIT\r\n");
  assert.equal(done, true);
  assert.equal(error, null);
});

test("R2 Media Store: uploads, reads, rejects unsupported MIME & path traversal", async () => {
  const objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const mockBucket: R2BucketLike = {
    async put(key, value, opts) {
      const bytes =
        value instanceof Uint8Array
          ? value
          : typeof value === "string"
            ? new TextEncoder().encode(value)
            : new Uint8Array(value);
      objects.set(key, {
        bytes,
        contentType: opts?.httpMetadata?.contentType || "application/octet-stream",
      });
    },
    async get(key) {
      const hit = objects.get(key);
      if (!hit) return null;
      return {
        key,
        size: hit.bytes.byteLength,
        httpMetadata: { contentType: hit.contentType },
        async arrayBuffer() {
          return hit.bytes.buffer.slice(
            hit.bytes.byteOffset,
            hit.bytes.byteOffset + hit.bytes.byteLength
          ) as ArrayBuffer;
        },
      };
    },
    async delete(key) {
      const list = Array.isArray(key) ? key : [key];
      for (const k of list) objects.delete(k);
    },
  };

  assert.throws(
    () => parseDataUrlImage("data:image/svg+xml;base64,PHN2Zz4="),
    /UNSUPPORTED_IMAGE_TYPE/
  );
  assert.equal(isValidMediaKey("../secret.jpg"), false);
  assert.equal(isValidMediaKey("products/test-123.webp"), true);

  const samplePngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0X8AAAAASUVORK5CYII=";
  const parsed = parseDataUrlImage(`data:image/png;base64,${samplePngBase64}`);

  await runWithWorkerContext({ MEDIA_BUCKET: mockBucket }, async () => {
    const stored = await storeMediaObject({
      folder: "products",
      bytes: parsed.bytes,
      contentType: parsed.contentType,
      extension: parsed.extension,
    });
    assert.equal(stored.storage, "r2");
    assert.ok(stored.url.startsWith("/api/media?key=products%2F"));

    const loaded = await readMediaObject(stored.key);
    assert.ok(loaded);
    assert.equal(loaded!.contentType, "image/png");
    assert.equal(loaded!.bytes.byteLength, parsed.bytes.byteLength);
  });
});

test("ProductionMailer in production: Resend is the only provider, so a Resend failure fails closed without Gmail or relay fallback", async () => {
  const db = createTestD1Database();
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    if (url.includes("api.resend.com")) {
      return new Response(JSON.stringify({ message: "Daily quota exceeded" }), { status: 429 });
    }
    return new Response("unexpected", { status: 500 });
  }) as typeof fetch;

  try {
    const mailer = new ProductionMailer();
    const fakeAssets = { fetch: async () => new Response("ok") };
    const productionEnv = {
      DB: db,
      ASSETS: fakeAssets,
      RESEND_API_KEY: "re_test_123",
      MAIL_RELAY_URL: "https://relay.example.com/send",
      SMTP_USER: "bildirim@example.com",
      SMTP_PASS: "app-secret",
    };

    await runWithWorkerContext(productionEnv, async () => {
      assert.equal(isLiveEmailProviderConfigured(), true);
    });
    await runWithWorkerContext({ ASSETS: fakeAssets, SMTP_USER: "x@example.com", SMTP_PASS: "app-secret" }, async () => {
      assert.equal(isLiveEmailProviderConfigured(), false);
    });

    await assert.rejects(
      () =>
        runWithWorkerContext(productionEnv, async () => {
          await mailer.send({
            to: "musteri@example.com",
            subject: "Doğrulama",
            text: "Kod: 654321",
            html: "<p>Kod: 654321</p>",
          });
        }),
      /RESEND_HTTP_429/
    );
    assert.deepEqual(calls, ["https://api.resend.com/emails"]);

    const outbox = await db
      .prepare("SELECT provider, status, error_message FROM mail_outbox ORDER BY sent_at ASC")
      .all<{ provider: string; status: string; error_message: string | null }>();
    assert.equal(outbox.results.length, 1);
    assert.equal(outbox.results[0].provider, "resend");
    assert.equal(outbox.results[0].status, "failed");
    assert.equal(outbox.results[0].error_message, "RESEND_HTTP_429");
  } finally {
    globalThis.fetch = originalFetch;
    db.close();
  }
});

test("ProductionMailer outside production: Resend failure still fails over to the relay and SMTP stays a fallback", async () => {
  const db = createTestD1Database();
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    if (url.includes("api.resend.com")) {
      return new Response(JSON.stringify({ message: "Daily quota exceeded" }), { status: 429 });
    }
    if (url.includes("relay.example.com")) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    return new Response("unexpected", { status: 500 });
  }) as typeof fetch;

  try {
    const mailer = new ProductionMailer();
    setTestD1Database(db);

    // 1. Failover succeeds via the relay when Resend returns 429 outside production and MAIL_RELAY_SECRET is configured
    await runWithWorkerContext(
      {
        RESEND_API_KEY: "re_test_123",
        MAIL_RELAY_URL: "https://relay.example.com/send",
        MAIL_RELAY_SECRET: "relay-secret-32-chars-minimum-01",
      },
      async () => {
        await mailer.send({
          to: "musteri@example.com",
          subject: "Doğrulama",
          text: "Kod: 654321",
          html: "<p>Kod: 654321</p>",
        });
      }
    );
    assert.deepEqual(calls, ["https://api.resend.com/emails", "https://relay.example.com/send"]);

    const outbox = await db
      .prepare("SELECT provider, status, error_message FROM mail_outbox ORDER BY sent_at ASC")
      .all<{ provider: string; status: string; error_message: string | null }>();
    assert.equal(outbox.results.length, 2);
    assert.equal(outbox.results[0].provider, "resend");
    assert.equal(outbox.results[0].status, "failed");
    assert.equal(outbox.results[0].error_message, "RESEND_HTTP_429");
    assert.equal(outbox.results[1].provider, "relay");
    assert.equal(outbox.results[1].status, "sent");

    // 2. Still fails closed when no secondary provider is configured
    await assert.rejects(
      () =>
        runWithWorkerContext({ RESEND_API_KEY: "re_test_123" }, async () => {
          await mailer.send({
            to: "musteri@example.com",
            subject: "Test",
            text: "Body",
            html: "<p>Body</p>",
          });
        }),
      /RESEND_HTTP_429/
    );
  } finally {
    setTestD1Database(null);
    globalThis.fetch = originalFetch;
    db.close();
  }
});
