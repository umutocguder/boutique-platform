/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert";
import crypto from "node:crypto";
import { AUTH_LIMITS, createAuthService } from "../src/lib/auth/service.ts";
import {
  decryptSensitiveField,
  encryptSensitiveField,
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
} from "../src/lib/auth/crypto.ts";
import { throttleLockMs } from "../src/lib/auth/types.ts";
import { computeMailRelaySignature } from "../src/lib/auth/mailer.ts";
import { getRequestIp } from "../src/lib/auth/request-ip.ts";
import { issueCaptcha, verifyCaptcha } from "../src/lib/auth/captcha.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import { CapturingMailer, MemoryAuthStore } from "./helpers/memory-store.ts";

const MASTER = "test-master-secret-for-hardening-tests-only";
const PII = "test-pii-key-for-hardening-tests-only-32";
const IP = "203.0.113.10";
const PASSWORD = "GucluSifre42";

function makeService(clock: { t: number }, extra: Partial<Parameters<typeof createAuthService>[0]> = {}) {
  const now = () => clock.t;
  const store = new MemoryAuthStore(now);
  const mailer = new CapturingMailer();
  const service = createAuthService({
    store,
    mailer,
    masterSecret: MASTER,
    now,
    verifyCaptchaToken: async () => true,
    ...extra,
  });
  return { store, mailer, service };
}

test("Throttle: parallel failures are counted atomically in D1 and lock the key", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const store = new D1AuthStore();
    const key = "login:email:race@example.com";
    const results = await Promise.all(
      Array.from({ length: 30 }, () => store.registerFailure(key, 5, 900, 60))
    );
    assert.deepStrictEqual(
      results.map((r) => r.failures).sort((a, b) => a - b),
      Array.from({ length: 30 }, (_, i) => i + 1)
    );
    assert.ok(results.filter((r) => r.failures >= 5).every((r) => r.lockedUntil !== null));
    const row = await db.prepare("SELECT failures FROM throttles WHERE key = ?").bind(key).first<{ failures: number }>();
    assert.strictEqual(Number(row?.failures), 30);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("Throttle: lock grows by doubling past the threshold and is capped at the window", () => {
  assert.strictEqual(throttleLockMs(5, 5, 900, 60), 60_000);
  assert.strictEqual(throttleLockMs(6, 5, 900, 60), 120_000);
  assert.strictEqual(throttleLockMs(7, 5, 900, 60), 240_000);
  assert.strictEqual(throttleLockMs(40, 5, 900, 60), 900_000);
});

test("Login: a locked e-mail is released after the short lock, not 15 minutes later", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { service, mailer } = makeService(clock);
  await service.register({ fullName: "Ayşe Yılmaz", email: "ayse@example.com", password: PASSWORD, passwordConfirm: PASSWORD, ip: IP, captchaToken: "ok" });
  await service.verifyEmail({ email: "ayse@example.com", code: mailer.lastCode("ayse@example.com"), ip: IP });

  for (let i = 0; i < AUTH_LIMITS.loginMaxFailuresPerEmail; i++) {
    await service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, captchaToken: "ok" });
  }
  assert.strictEqual((await service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, captchaToken: "ok" })).status, 429);
  clock.t += AUTH_LIMITS.loginLockSeconds * 1000 + 1000;
  assert.strictEqual((await service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, captchaToken: "ok" })).status, 200);
});

test("Password hashing: new hashes carry their cost, legacy hashes still verify and are flagged for upgrade", async () => {
  const { salt, hash } = await hashPassword("GucluSifre42");
  // Cloudflare Workers cap PBKDF2 at 100000 iterations; a higher cost breaks every login in production.
  assert.match(hash, /^pbkdf2-sha512\$100000\$[0-9a-f]+$/);
  assert.strictEqual(await verifyPassword("GucluSifre42", salt, hash), true);
  assert.strictEqual(await verifyPassword("Yanlis12345", salt, hash), false);
  assert.strictEqual(passwordHashNeedsUpgrade(hash), false);

  const legacySalt = "ab".repeat(32);
  const legacyHash = crypto.pbkdf2Sync("GucluSifre42", legacySalt, 100000, 64, "sha512").toString("hex");
  assert.strictEqual(await verifyPassword("GucluSifre42", legacySalt, legacyHash), true);
  assert.strictEqual(await verifyPassword("Yanlis12345", legacySalt, legacyHash), false);
  assert.strictEqual(passwordHashNeedsUpgrade(legacyHash), true);
});

test("Login: a legacy password hash is upgraded on the next successful login", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { store, service } = makeService(clock);
  const legacySalt = "cd".repeat(32);
  const legacyHash = crypto.pbkdf2Sync(PASSWORD, legacySalt, 100000, 64, "sha512").toString("hex");
  await store.createCustomer({ email: "eski@example.com", fullName: "Eski Müşteri", passwordHash: legacyHash, passwordSalt: legacySalt });
  await store.updateCustomer((await store.findCustomerByEmail("eski@example.com"))!.id, { emailVerifiedAt: new Date(clock.t).toISOString() });

  const res = await service.login({ email: "eski@example.com", password: PASSWORD, ip: IP, captchaToken: "ok" });
  assert.strictEqual(res.status, 200);
  const stored = await store.findCustomerByEmail("eski@example.com");
  assert.strictEqual(passwordHashNeedsUpgrade(stored!.passwordHash), false);
  assert.strictEqual(await verifyPassword(PASSWORD, stored!.passwordSalt, stored!.passwordHash), true);
});

test("Captcha: a math answer without a Turnstile token never passes when captcha is required", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { service } = makeService(clock, { verifyCaptchaToken: async () => false });
  const res = await service.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    captchaAnswer: "12",
  });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.body.captchaRequired, true);
});

test("Captcha: production refuses unsafe auth options at construction", () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const clock = { t: 1 };
    assert.throws(() => makeService(clock, { requireCaptcha: false }), /AUTH_UNSAFE_OPTION_IN_PRODUCTION/);
    assert.throws(() => makeService(clock, { autoVerifyOnRegister: true }), /AUTH_UNSAFE_OPTION_IN_PRODUCTION/);
  } finally {
    if (prev === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prev;
  }
});

test("Captcha: a forged token is rejected before its nonce is recorded", async () => {
  const store = new MemoryAuthStore(() => 1_000);
  const challenge = issueCaptcha("captcha-key", 1_000);
  const match = challenge.question.match(/^(\d+) ([+\-×]) (\d+)$/);
  assert.ok(match);
  const left = Number(match![1]);
  const right = Number(match![3]);
  const answer = match![2] === "+" ? left + right : match![2] === "-" ? left - right : left * right;

  assert.strictEqual(await verifyCaptcha("captcha-key", store, 1_000, challenge.token, String(answer + 1)), false);
  assert.strictEqual(store.captchaUsed.size, 0);

  assert.strictEqual(await verifyCaptcha("captcha-key", store, 1_000, challenge.token, String(answer)), true);
  assert.strictEqual(await verifyCaptcha("captcha-key", store, 1_000, challenge.token, String(answer)), false);
});

test("Register: a second sign-up cannot replace the password of an unverified account", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { service, mailer } = makeService(clock);
  const base = { fullName: "Mağdur", email: "magdur@example.com", ip: IP, captchaToken: "ok" };
  await service.register({ ...base, password: PASSWORD, passwordConfirm: PASSWORD });
  const code = mailer.lastCode("magdur@example.com");

  await service.register({ ...base, password: "Saldiri2026x", passwordConfirm: "Saldiri2026x" });
  assert.strictEqual((await service.verifyEmail({ email: "magdur@example.com", code, ip: IP })).status, 200);
  assert.strictEqual((await service.login({ email: "magdur@example.com", password: "Saldiri2026x", ip: IP, captchaToken: "ok" })).status, 401);
  assert.strictEqual((await service.login({ email: "magdur@example.com", password: PASSWORD, ip: IP, captchaToken: "ok" })).status, 200);
});

test("Register: repeated sign-ups for one e-mail stop sending mail at the per-e-mail cap", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { service, mailer } = makeService(clock);
  const body = { fullName: "Ayşe Yılmaz", email: "spam@example.com", password: PASSWORD, passwordConfirm: PASSWORD, ip: IP, captchaToken: "ok" };
  for (let i = 0; i < 12; i++) {
    clock.t += 61_000;
    await service.register({ ...body, ip: `198.51.100.${i}` });
  }
  assert.ok(mailer.sent.length <= AUTH_LIMITS.mailMax, `sent ${mailer.sent.length} mails`);
});

test("Session: absolute lifetime ends a session that is refreshed continuously", async () => {
  const clock = { t: 1_800_000_000_000 };
  const { service, mailer } = makeService(clock);
  await service.register({ fullName: "Ayşe Yılmaz", email: "ayse@example.com", password: PASSWORD, passwordConfirm: PASSWORD, ip: IP, captchaToken: "ok" });
  const verified = await service.verifyEmail({ email: "ayse@example.com", code: mailer.lastCode("ayse@example.com"), ip: IP });
  let token = verified.session!.token;
  const start = clock.t;
  let status = 200;
  while (status === 200 && clock.t - start < 30 * 24 * 60 * 60 * 1000) {
    clock.t += 40 * 60 * 1000;
    const res = await service.me(token);
    status = res.status;
    if (res.session) token = res.session.token;
  }
  assert.strictEqual(status, 401);
  assert.ok(clock.t - start <= AUTH_LIMITS.sessionMaxAgeMs + 40 * 60 * 1000);
});

test("Mail relay: signature covers html and timestamp", () => {
  const sign = (html: string, timestamp: number) =>
    computeMailRelaySignature("alici@example.com", "Konu", "metin", html, timestamp, "relay-secret");
  const base = sign("<p>x</p>", 1000);
  assert.strictEqual(base, sign("<p>x</p>", 1000));
  assert.notStrictEqual(base, sign("<p>phish</p>", 1000));
  assert.notStrictEqual(base, sign("<p>x</p>", 1001));
});

test("Client IP: only the Cloudflare header is trusted", () => {
  const withHeaders = (headers: Record<string, string>) => ({ headers: new Headers(headers) });
  assert.strictEqual(getRequestIp(withHeaders({ "cf-connecting-ip": "198.51.100.7" })), "198.51.100.7");
  assert.strictEqual(getRequestIp(withHeaders({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" })), "unknown");
  assert.strictEqual(getRequestIp(withHeaders({})), "unknown");
});

test("PII: values written under the master secret still decrypt once a separate PII key is set", async () => {
  const legacy = encryptSensitiveField("12345678901", MASTER);
  const current = encryptSensitiveField("12345678901", PII);
  assert.strictEqual(decryptSensitiveField(legacy, PII, MASTER), "12345678901");
  assert.strictEqual(decryptSensitiveField(current, PII, MASTER), "12345678901");
  assert.strictEqual(decryptSensitiveField(current, MASTER), "");

  const clock = { t: 1_800_000_000_000 };
  const { service, mailer } = makeService(clock, { piiSecret: PII });
  await service.register({ fullName: "Ayşe Yılmaz", email: "ayse@example.com", password: PASSWORD, passwordConfirm: PASSWORD, ip: IP, captchaToken: "ok" });
  const verified = await service.verifyEmail({ email: "ayse@example.com", code: mailer.lastCode("ayse@example.com"), ip: IP });
  const saved = await service.saveAddress(verified.session!.token, {
    fullName: "Ayşe Yılmaz", phone: "0532 000 00 00", identityNumber: "12345678901",
    city: "Konya", district: "Karatay", address: "Sarıyakup Mah. No:1",
  });
  assert.strictEqual(saved.status, 200);
  const me = await service.me(verified.session!.token);
  const customer = me.body.customer as { savedAddresses: Array<{ identityNumber: string }> };
  // The account response shows only the masked TCKN; the stored value is checked at the top of this test.
  assert.strictEqual(customer.savedAddresses[0].identityNumber, "123******01");
});
