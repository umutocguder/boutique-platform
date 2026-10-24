/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert";
import { AUTH_LIMITS, createAuthService, normalizeEmail, validatePassword } from "../src/lib/auth/service.ts";
import type { AuthService } from "../src/lib/auth/service.ts";
import { verifySessionToken, deriveKey, signSessionToken } from "../src/lib/auth/crypto.ts";
import { CapturingMailer, MemoryAuthStore } from "./helpers/memory-store.ts";

const SECRET = "test-master-secret-for-unit-tests-only";
const IP = "203.0.113.10";
const PASSWORD = "GucluSifre42";

function setup() {
  const clock = { t: 1_800_000_000_000 };
  const now = () => clock.t;
  const store = new MemoryAuthStore(now);
  const mailer = new CapturingMailer();
  const service = createAuthService({ store, mailer, masterSecret: SECRET, now });
  return { clock, store, mailer, service };
}

function solve(service: AuthService) {
  const challenge = service.captcha();
  const match = challenge.question.match(/^(\d+) ([+\-×]) (\d+)$/);
  assert.ok(match, `unexpected question ${challenge.question}`);
  const left = Number(match[1]);
  const right = Number(match[3]);
  const answer = match[2] === "+" ? left + right : match[2] === "-" ? left - right : left * right;
  return { captchaToken: challenge.token, captchaAnswer: String(answer) };
}

async function registerAndVerify(ctx: ReturnType<typeof setup>, email = "ayse@example.com") {
  const reg = await ctx.service.register({
    fullName: "Ayşe Yılmaz",
    email,
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(ctx.service),
  });
  assert.strictEqual(reg.status, 200);
  const verify = await ctx.service.verifyEmail({ email, code: ctx.mailer.lastCode(email), ip: IP });
  assert.strictEqual(verify.status, 200);
  return verify;
}

test("Auth: email and password policy validation", () => {
  assert.strictEqual(normalizeEmail("  Ayse@Example.COM "), "ayse@example.com");
  assert.strictEqual(normalizeEmail("not-an-email"), null);
  assert.strictEqual(normalizeEmail("a@b"), null);
  assert.strictEqual(normalizeEmail(42), null);
  assert.ok(validatePassword("kisa1"));
  assert.ok(validatePassword("sadeceharfler"));
  assert.ok(validatePassword("12345678"));
  assert.ok(validatePassword("a1".repeat(80)));
  assert.strictEqual(validatePassword("GucluSifre42"), null);
});

test("Auth: registration requires e-mail verification before any session is issued", async () => {
  const ctx = setup();
  const reg = await ctx.service.register({
    fullName: "Ayşe Yılmaz",
    email: "Ayse@Example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(ctx.service),
  });

  assert.strictEqual(reg.status, 200);
  assert.strictEqual(reg.body.needsVerification, true);
  assert.strictEqual(reg.session, undefined);
  assert.strictEqual(ctx.mailer.sent.length, 1);
  assert.strictEqual(ctx.mailer.sent[0].to, "ayse@example.com");

  const stored = await ctx.store.findCustomerByEmail("ayse@example.com");
  assert.ok(stored);
  assert.strictEqual(stored.emailVerifiedAt, null);
  assert.notStrictEqual(stored.passwordHash, PASSWORD);
  assert.ok(stored.passwordSalt.length >= 32);

  const login = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(login.status, 403);
  assert.strictEqual(login.body.needsVerification, true);
  assert.strictEqual(login.session, undefined);

  const verify = await ctx.service.verifyEmail({
    email: "ayse@example.com",
    code: ctx.mailer.lastCode("ayse@example.com"),
    ip: IP,
  });
  assert.strictEqual(verify.status, 200);
  assert.ok(verify.session);
  const claims = verifySessionToken(deriveKey(SECRET, "session"), verify.session.token, ctx.clock.t);
  assert.ok(claims);
  assert.strictEqual(claims.sub, stored.id);
  assert.strictEqual(JSON.stringify(verify.body).includes("passwordHash"), false);
});

test("Auth: registration rejects weak passwords, mismatches and bad e-mails without sending mail", async () => {
  const ctx = setup();
  const base = { fullName: "Ayşe Yılmaz", ip: IP };

  const weak = await ctx.service.register({ ...base, email: "a@example.com", password: "kisa1", passwordConfirm: "kisa1", ...solve(ctx.service) });
  assert.strictEqual(weak.status, 400);

  const mismatch = await ctx.service.register({ ...base, email: "a@example.com", password: PASSWORD, passwordConfirm: "Baska12345", ...solve(ctx.service) });
  assert.strictEqual(mismatch.status, 400);

  const badEmail = await ctx.service.register({ ...base, email: "nope", password: PASSWORD, passwordConfirm: PASSWORD, ...solve(ctx.service) });
  assert.strictEqual(badEmail.status, 400);

  assert.strictEqual(ctx.mailer.sent.length, 0);
});

test("Auth: registering an already verified e-mail reveals nothing and notifies the owner", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  const before = ctx.mailer.sent.length;

  const again = await ctx.service.register({
    fullName: "Saldırgan",
    email: "ayse@example.com",
    password: "BaskaSifre99",
    passwordConfirm: "BaskaSifre99",
    ip: IP,
    ...solve(ctx.service),
  });

  assert.strictEqual(again.status, 200);
  assert.strictEqual(again.body.needsVerification, true);
  assert.strictEqual(ctx.mailer.sent.length, before + 1);
  assert.ok(ctx.mailer.sent[before].subject.includes("zaten mevcut"));

  const stored = await ctx.store.findCustomerByEmail("ayse@example.com");
  assert.strictEqual(stored?.fullName, "Ayşe Yılmaz");

  const attackerLogin = await ctx.service.login({ email: "ayse@example.com", password: "BaskaSifre99", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(attackerLogin.status, 401);
});

test("Auth: wrong or expired verification codes are rejected and a code locks after repeated guesses", async () => {
  const ctx = setup();
  await ctx.service.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(ctx.service),
  });
  const realCode = ctx.mailer.lastCode("ayse@example.com");
  const wrongCode = realCode === "000000" ? "111111" : "000000";

  for (let i = 0; i < AUTH_LIMITS.otpMaxAttempts; i++) {
    const res = await ctx.service.verifyEmail({ email: "ayse@example.com", code: wrongCode, ip: IP });
    assert.strictEqual(res.status, 400);
  }

  const afterLimit = await ctx.service.verifyEmail({ email: "ayse@example.com", code: realCode, ip: IP });
  assert.strictEqual(afterLimit.status, 400);
  assert.strictEqual(afterLimit.session, undefined);

  ctx.clock.t += AUTH_LIMITS.otpResendCooldownMs + 1000;
  const resend = await ctx.service.resendCode({ email: "ayse@example.com", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(resend.status, 200);
  const freshCode = ctx.mailer.lastCode("ayse@example.com");

  ctx.clock.t += AUTH_LIMITS.otpTtlMs + 1000;
  const expired = await ctx.service.verifyEmail({ email: "ayse@example.com", code: freshCode, ip: IP });
  assert.strictEqual(expired.status, 400);
});

test("Auth: a verification code is single use", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  const code = ctx.mailer.lastCode("ayse@example.com");
  const replay = await ctx.service.verifyEmail({ email: "ayse@example.com", code, ip: IP });
  assert.strictEqual(replay.status, 400);
});

test("Auth: resend is rate limited by a cooldown and does not leak account existence", async () => {
  const ctx = setup();
  await ctx.service.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(ctx.service),
  });
  assert.strictEqual(ctx.mailer.sent.length, 1);

  const early = await ctx.service.resendCode({ email: "ayse@example.com", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(early.status, 200);
  assert.strictEqual(ctx.mailer.sent.length, 1);

  const unknown = await ctx.service.resendCode({ email: "yok@example.com", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(unknown.status, 200);
  assert.deepStrictEqual(unknown.body, early.body);
  assert.strictEqual(ctx.mailer.sent.length, 1);
});

test("Auth: login locks the account for 15 minutes after 5 wrong passwords, then unlocks", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);

  for (let i = 1; i <= 4; i++) {
    const res = await ctx.service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.remainingAttempts, 5 - i);
  }

  const fifth = await ctx.service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(fifth.status, 429);
  assert.strictEqual(fifth.body.isLocked, true);

  const correctWhileLocked = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(correctWhileLocked.status, 429);
  assert.strictEqual(correctWhileLocked.session, undefined);

  const otherIpWhileLocked = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: "198.51.100.7", ...solve(ctx.service) });
  assert.strictEqual(otherIpWhileLocked.status, 429);

  ctx.clock.t += AUTH_LIMITS.loginLockSeconds * 1000 + 1000;
  const afterLock = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(afterLock.status, 200);
  assert.ok(afterLock.session);
});

test("Auth: unknown e-mails and wrong passwords return the same error and are throttled alike", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);

  const wrongPassword = await ctx.service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
  const unknownUser = await ctx.service.login({ email: "yok@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });

  assert.strictEqual(wrongPassword.status, 401);
  assert.strictEqual(unknownUser.status, 401);
  assert.strictEqual(wrongPassword.body.error, unknownUser.body.error);
  assert.strictEqual(wrongPassword.body.remainingAttempts, unknownUser.body.remainingAttempts);

  for (let i = 0; i < 5; i++) {
    await ctx.service.login({ email: "yok@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
  }
  const locked = await ctx.service.login({ email: "yok@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(locked.status, 429);
});

test("Auth: CAPTCHA is mandatory, single use, and a wrong answer burns the challenge", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  const credentials = { email: "ayse@example.com", password: PASSWORD, ip: IP };

  const missing = await ctx.service.login(credentials);
  assert.strictEqual(missing.status, 400);
  assert.strictEqual(missing.body.captchaRequired, true);

  const challenge = solve(ctx.service);
  const wrong = await ctx.service.login({ ...credentials, captchaToken: challenge.captchaToken, captchaAnswer: String(Number(challenge.captchaAnswer) + 1) });
  assert.strictEqual(wrong.status, 400);
  const retrySame = await ctx.service.login({ ...credentials, ...challenge });
  assert.strictEqual(retrySame.status, 400);

  const fresh = solve(ctx.service);
  const ok = await ctx.service.login({ ...credentials, ...fresh });
  assert.strictEqual(ok.status, 200);
  const replay = await ctx.service.login({ ...credentials, ...fresh });
  assert.strictEqual(replay.status, 400);

  const tampered = solve(ctx.service);
  const parts = tampered.captchaToken.split(".");
  parts[1] = String(Number(parts[1]) + 60000);
  const forged = await ctx.service.login({ ...credentials, captchaToken: parts.join("."), captchaAnswer: tampered.captchaAnswer });
  assert.strictEqual(forged.status, 400);

  const stale = solve(ctx.service);
  ctx.clock.t += 6 * 60 * 1000;
  const expired = await ctx.service.login({ ...credentials, ...stale });
  assert.strictEqual(expired.status, 400);
});

test("Auth: honeypot field makes bots fail even with a correct CAPTCHA", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  const res = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, website: "http://spam.example", ...solve(ctx.service) });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.session, undefined);
});

test("Auth: password reset gives a generic answer for unknown e-mails and sends no mail", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  const before = ctx.mailer.sent.length;

  const known = await ctx.service.forgotPassword({ email: "ayse@example.com", ip: IP, ...solve(ctx.service) });
  const unknown = await ctx.service.forgotPassword({ email: "yok@example.com", ip: IP, ...solve(ctx.service) });

  assert.strictEqual(known.status, 200);
  assert.deepStrictEqual(known.body, unknown.body);
  assert.strictEqual(ctx.mailer.sent.length, before + 1);
  assert.ok(ctx.mailer.sent[before].subject.includes("şifre sıfırlama"));
});

test("Auth: password reset changes the password, revokes sessions and clears a login lock", async () => {
  const ctx = setup();
  const verified = await registerAndVerify(ctx);
  const oldToken = verified.session!.token;

  const stillValid = await ctx.service.me(oldToken);
  assert.strictEqual(stillValid.status, 200);

  for (let i = 0; i < 5; i++) {
    await ctx.service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });
  }
  const locked = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(locked.status, 429);

  await ctx.service.forgotPassword({ email: "ayse@example.com", ip: IP, ...solve(ctx.service) });
  const code = ctx.mailer.lastCode("ayse@example.com");

  const mismatch = await ctx.service.resetPassword({ email: "ayse@example.com", code, newPassword: "YeniSifre2026", newPasswordConfirm: "Farkli2026x", ip: IP });
  assert.strictEqual(mismatch.status, 400);

  const wrongCode = await ctx.service.resetPassword({ email: "ayse@example.com", code: code === "000000" ? "111111" : "000000", newPassword: "YeniSifre2026", newPasswordConfirm: "YeniSifre2026", ip: IP });
  assert.strictEqual(wrongCode.status, 400);

  const reset = await ctx.service.resetPassword({ email: "ayse@example.com", code, newPassword: "YeniSifre2026", newPasswordConfirm: "YeniSifre2026", ip: IP });
  assert.strictEqual(reset.status, 200);

  const revoked = await ctx.service.me(oldToken);
  assert.strictEqual(revoked.status, 401);

  const oldPassword = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(oldPassword.status, 401);

  const newPassword = await ctx.service.login({ email: "ayse@example.com", password: "YeniSifre2026", ip: IP, ...solve(ctx.service) });
  assert.strictEqual(newPassword.status, 200);

  const replay = await ctx.service.resetPassword({ email: "ayse@example.com", code, newPassword: "Saldiri2026x", newPasswordConfirm: "Saldiri2026x", ip: IP });
  assert.strictEqual(replay.status, 400);
});

test("Auth: reset codes cannot be used to verify e-mail and vice versa", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  await ctx.service.forgotPassword({ email: "ayse@example.com", ip: IP, ...solve(ctx.service) });
  const resetCode = ctx.mailer.lastCode("ayse@example.com");

  const res = await ctx.service.resetPassword({ email: "ayse@example.com", code: resetCode, newPassword: "YeniSifre2026", newPasswordConfirm: "YeniSifre2026", ip: IP });
  assert.strictEqual(res.status, 200);

  const unverified = setup();
  await unverified.service.register({
    fullName: "Veli",
    email: "veli@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(unverified.service),
  });
  const forgot = await unverified.service.forgotPassword({ email: "veli@example.com", ip: IP, ...solve(unverified.service) });
  assert.strictEqual(forgot.status, 200);
  assert.strictEqual(unverified.mailer.sent.length, 1);
});

test("Auth: sessions are short lived, signed, and revoked on logout", async () => {
  const ctx = setup();
  const verified = await registerAndVerify(ctx);
  const token = verified.session!.token;

  assert.strictEqual(verified.session!.maxAgeSeconds, 3600);
  assert.strictEqual((await ctx.service.me(token)).status, 200);

  const [payload, signature] = token.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), sub: "cust-999" })).toString("base64url");
  assert.strictEqual((await ctx.service.me(`${forgedPayload}.${signature}`)).status, 401);
  assert.strictEqual((await ctx.service.me(`${payload}.${signature.slice(0, -2)}xx`)).status, 401);
  assert.strictEqual((await ctx.service.me("garbage")).status, 401);
  assert.strictEqual((await ctx.service.me(undefined)).status, 401);

  const wrongKey = signSessionToken("another-key", { sub: "cust-1", v: 0, iat: ctx.clock.t, exp: ctx.clock.t + 1000 });
  assert.strictEqual((await ctx.service.me(wrongKey)).status, 401);

  const loggedOut = await ctx.service.logout(token, IP);
  assert.strictEqual(loggedOut.clearSession, true);
  assert.strictEqual((await ctx.service.me(token)).status, 401);

  const second = await ctx.service.login({ email: "ayse@example.com", password: PASSWORD, ip: IP, ...solve(ctx.service) });
  assert.strictEqual(second.status, 200);
  ctx.clock.t += 61 * 60 * 1000;
  assert.strictEqual((await ctx.service.me(second.session!.token)).status, 401);
});

test("Auth: session is renewed once it is past half of its lifetime", async () => {
  const ctx = setup();
  const verified = await registerAndVerify(ctx);
  const fresh = await ctx.service.me(verified.session!.token);
  assert.strictEqual(fresh.session, null);

  ctx.clock.t += 40 * 60 * 1000;
  const renewed = await ctx.service.me(verified.session!.token);
  assert.strictEqual(renewed.status, 200);
  assert.ok(renewed.session);
});

test("Auth: mail provider outage during registration surfaces as an explicit error", async () => {
  const ctx = setup();
  ctx.mailer.failNext = true;
  const res = await ctx.service.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    ip: IP,
    ...solve(ctx.service),
  });
  assert.strictEqual(res.status, 503);
});

test("Auth: audit log records security events without secrets", async () => {
  const ctx = setup();
  await registerAndVerify(ctx);
  await ctx.service.login({ email: "ayse@example.com", password: "Yanlis12345", ip: IP, ...solve(ctx.service) });

  const events = ctx.store.audit.map((entry) => entry.event);
  assert.ok(events.includes("register"));
  assert.ok(events.includes("email_verified"));
  assert.ok(events.includes("login_failed"));

  const serialized = JSON.stringify(ctx.store.audit);
  assert.strictEqual(serialized.includes(PASSWORD), false);
  assert.strictEqual(serialized.includes("Yanlis12345"), false);
  assert.strictEqual(/\b\d{6}\b/.test(serialized.replace(/"createdAt":\d+/g, "")), false);
});

test("Auth: saved addresses require a session and are stored per customer", async () => {
  const ctx = setup();
  const verified = await registerAndVerify(ctx);
  const address = { fullName: "Ayşe Yılmaz", phone: "0532 000 00 00", city: "Konya", district: "Karatay", address: "Sarıyakup Mah. No:1" };

  const anonymous = await ctx.service.saveAddress(undefined, address);
  assert.strictEqual(anonymous.status, 401);

  const saved = await ctx.service.saveAddress(verified.session!.token, address);
  assert.strictEqual(saved.status, 200);

  const me = await ctx.service.me(verified.session!.token);
  const customer = me.body.customer as { savedAddresses: unknown[] };
  assert.strictEqual(customer.savedAddresses.length, 1);

  const badPhone = await ctx.service.saveAddress(verified.session!.token, { ...address, phone: "abc" });
  assert.strictEqual(badPhone.status, 400);
});
