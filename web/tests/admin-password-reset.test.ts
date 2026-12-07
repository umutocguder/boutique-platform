import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import { hashPassword } from "../src/lib/auth/crypto.ts";
import {
  completeAdminLogin,
  confirmAdminPasswordReset,
  loginAdminWithPassword,
  requestAdminPasswordReset,
  verifyAdminSessionFromToken,
} from "../src/lib/auth/admin-auth-service.ts";
import type { MailMessage, Mailer } from "../src/lib/auth/types.ts";

const MASTER_SECRET = "test-customer-master-secret-for-admin-reset-0123456789";
const ADMIN_EMAIL = "admin@missbetyy.com";
const RECOVERY_EMAIL = "owner@example.test";
const OLD_PASSWORD = "EskiParola123";
const NEW_PASSWORD = "YeniParola4567";
const WRONG_PASSWORD = "YanlisParola1";
const IP = "203.0.113.7";
const GENERIC_MESSAGE = "Bu e-posta yönetici hesabına aitse, kayıtlı kurtarma adresine 6 haneli kod gönderildi.";
const TEST_ENV = {
  ADMIN_SESSION_SECRET: "test-admin-session-secret-0123456789abcdef",
  ADMIN_RECOVERY_EMAIL: RECOVERY_EMAIL,
  ALERT_EMAIL: undefined as string | undefined,
};

function fakeMailer(): { sent: MailMessage[]; mailer: Mailer } {
  const sent: MailMessage[] = [];
  return { sent, mailer: { async send(message: MailMessage) { sent.push(message); } } };
}

function codeFrom(message: MailMessage): string {
  const match = message.text.match(/kodunuz: (\d{6})/);
  assert.ok(match, "the reset email carries a 6 digit code");
  return match[1];
}

// Password step, then the emailed login code (the second factor). Returns the step-2 result, which holds the session.
async function signIn(password: string, sent: MailMessage[], deps: { mailer: Mailer; masterSecret: string }) {
  const step = await loginAdminWithPassword({ email: ADMIN_EMAIL, password, ip: IP }, deps);
  assert.equal(step.status, 200);
  assert.equal(step.sessionToken, undefined, "no session before the second factor");
  return completeAdminLogin(
    { pendingToken: step.body.pendingToken as string, code: codeFrom(sent[sent.length - 1]), ip: IP },
    deps
  );
}

// Runs fn against a fresh in-memory D1 with one active admin, with the given env overrides applied.
async function withAdminDb(env: Partial<typeof TEST_ENV>, fn: () => Promise<void>) {
  const merged = { ...TEST_ENV, ...env };
  const previous: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(merged)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  setTestD1Database(createTestD1Database());
  try {
    const { salt, hash } = await hashPassword(OLD_PASSWORD);
    await new D1AuthStore().upsertAdminUser({
      email: ADMIN_EMAIL,
      fullName: "Yönetici",
      passwordHash: hash,
      passwordSalt: salt,
    });
    await fn();
  } finally {
    setTestD1Database(null);
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("reset request answers with the generic message for an unknown email and sends nothing", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const result = await requestAdminPasswordReset(
      { email: "nobody@example.test", ip: IP },
      { mailer, masterSecret: MASTER_SECRET }
    );
    assert.equal(result.status, 200);
    assert.equal(result.body.message, GENERIC_MESSAGE);
    assert.equal(sent.length, 0);
  }));

test("reset code for the admin goes to ADMIN_RECOVERY_EMAIL, never to the admin login address", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const result = await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, { mailer, masterSecret: MASTER_SECRET });
    assert.equal(result.body.message, GENERIC_MESSAGE, "same answer as for an unknown email");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, RECOVERY_EMAIL);
    assert.notEqual(sent[0].to, ADMIN_EMAIL);
    assert.match(sent[0].subject, /yönetici paneli şifre sıfırlama kodu/);
    assert.match(sent[0].text, /yok sayabilirsiniz/);
    codeFrom(sent[0]);
  }));

test("reset code falls back to ALERT_EMAIL when ADMIN_RECOVERY_EMAIL is unset", () =>
  withAdminDb({ ADMIN_RECOVERY_EMAIL: undefined, ALERT_EMAIL: "alert@example.test" }, async () => {
    const { sent, mailer } = fakeMailer();
    await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, { mailer, masterSecret: MASTER_SECRET });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "alert@example.test");
  }));

test("reset request sends nothing when no recovery address is configured, and still answers generically", () =>
  withAdminDb({ ADMIN_RECOVERY_EMAIL: undefined, ALERT_EMAIL: undefined }, async () => {
    const { sent, mailer } = fakeMailer();
    const result = await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, { mailer, masterSecret: MASTER_SECRET });
    assert.equal(result.body.message, GENERIC_MESSAGE);
    assert.equal(sent.length, 0);
  }));

test("a valid code sets the new password, ends existing admin sessions and clears the login lock", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const store = new D1AuthStore();
    const deps = { mailer, masterSecret: MASTER_SECRET };

    const oldLogin = await signIn(OLD_PASSWORD, sent, deps);
    assert.equal(oldLogin.status, 200);
    const oldToken = oldLogin.sessionToken!;

    for (let i = 0; i < 5; i++) {
      await loginAdminWithPassword({ email: ADMIN_EMAIL, password: WRONG_PASSWORD, ip: IP }, deps);
    }
    assert.equal((await loginAdminWithPassword({ email: ADMIN_EMAIL, password: OLD_PASSWORD, ip: IP }, deps)).status, 429);

    const before = (await store.findAdminByEmail(ADMIN_EMAIL))!.tokenVersion;
    await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, deps);
    const code = codeFrom(sent[sent.length - 1]);

    const confirm = { email: ADMIN_EMAIL, code, newPassword: NEW_PASSWORD, ip: IP };
    const result = await confirmAdminPasswordReset(confirm, { masterSecret: MASTER_SECRET });
    assert.equal(result.status, 200);

    assert.equal((await store.findAdminByEmail(ADMIN_EMAIL))!.tokenVersion, before + 1);
    assert.equal((await verifyAdminSessionFromToken(oldToken)).status, 401, "existing session is revoked");
    assert.equal((await loginAdminWithPassword({ email: ADMIN_EMAIL, password: OLD_PASSWORD, ip: IP }, deps)).status, 401);
    const relogin = await signIn(NEW_PASSWORD, sent, deps);
    assert.equal(relogin.status, 200);
    assert.ok(relogin.sessionToken, "the new password completes the second factor");

    const replay = await confirmAdminPasswordReset(confirm, { masterSecret: MASTER_SECRET });
    assert.equal(replay.status, 400, "a consumed code cannot be used again");
  }));

test("a weak new password is refused without burning the code", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, { mailer, masterSecret: MASTER_SECRET });
    const code = codeFrom(sent[0]);

    const weak = await confirmAdminPasswordReset(
      { email: ADMIN_EMAIL, code, newPassword: "kisa", ip: IP },
      { masterSecret: MASTER_SECRET }
    );
    assert.equal(weak.status, 400);

    const ok = await confirmAdminPasswordReset(
      { email: ADMIN_EMAIL, code, newPassword: NEW_PASSWORD, ip: IP },
      { masterSecret: MASTER_SECRET }
    );
    assert.equal(ok.status, 200);
  }));

test("five wrong codes exhaust the reset code, so even the right code is then refused", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    await requestAdminPasswordReset({ email: ADMIN_EMAIL, ip: IP }, { mailer, masterSecret: MASTER_SECRET });
    const code = codeFrom(sent[0]);
    const wrong = code === "000000" ? "111111" : "000000";

    for (let i = 0; i < 5; i++) {
      const attempt = await confirmAdminPasswordReset(
        { email: ADMIN_EMAIL, code: wrong, newPassword: NEW_PASSWORD, ip: IP },
        { masterSecret: MASTER_SECRET }
      );
      assert.equal(attempt.status, 400);
    }

    const locked = await confirmAdminPasswordReset(
      { email: ADMIN_EMAIL, code, newPassword: NEW_PASSWORD, ip: IP },
      { masterSecret: MASTER_SECRET }
    );
    assert.equal(locked.status, 400);
    assert.equal((await loginAdminWithPassword({ email: ADMIN_EMAIL, password: OLD_PASSWORD, ip: IP }, { mailer: fakeMailer().mailer, masterSecret: MASTER_SECRET })).status, 200);
  }));

test("an expired reset code is refused", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const requestedAt = Date.now();
    await requestAdminPasswordReset(
      { email: ADMIN_EMAIL, ip: IP },
      { mailer, masterSecret: MASTER_SECRET, now: () => requestedAt }
    );
    const code = codeFrom(sent[0]);

    const expired = await confirmAdminPasswordReset(
      { email: ADMIN_EMAIL, code, newPassword: NEW_PASSWORD, ip: IP },
      { masterSecret: MASTER_SECRET, now: () => requestedAt + 11 * 60 * 1000 }
    );
    assert.equal(expired.status, 400);
    assert.equal((await loginAdminWithPassword({ email: ADMIN_EMAIL, password: OLD_PASSWORD, ip: IP }, { mailer: fakeMailer().mailer, masterSecret: MASTER_SECRET })).status, 200);
  }));

test("the request step stops sending after five requests per address in an hour", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const start = Date.now();
    for (let i = 0; i < 6; i++) {
      // Advancing the clock past the 60 second resend cooldown, so only the hourly limit can stop a send.
      const result = await requestAdminPasswordReset(
        { email: ADMIN_EMAIL, ip: IP },
        { mailer, masterSecret: MASTER_SECRET, now: () => start + i * 61_000 }
      );
      assert.equal(result.body.message, GENERIC_MESSAGE);
    }
    assert.equal(sent.length, 5);
  }));

test("confirm calls from one IP are capped, and a locked IP is refused before any audit write", () =>
  withAdminDb({}, async () => {
    for (let i = 0; i < 20; i++) {
      const attempt = await confirmAdminPasswordReset(
        { email: ADMIN_EMAIL, code: "000000", newPassword: NEW_PASSWORD, ip: IP },
        { masterSecret: MASTER_SECRET }
      );
      assert.equal(attempt.status, 400);
    }
    const limited = await confirmAdminPasswordReset(
      { email: ADMIN_EMAIL, code: "000000", newPassword: NEW_PASSWORD, ip: IP },
      { masterSecret: MASTER_SECRET }
    );
    assert.equal(limited.status, 429);
    assert.equal((await loginAdminWithPassword({ email: ADMIN_EMAIL, password: OLD_PASSWORD, ip: IP }, { mailer: fakeMailer().mailer, masterSecret: MASTER_SECRET })).status, 200);
  }));

test("an oversized address is answered generically and sends nothing", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const result = await requestAdminPasswordReset(
      { email: `${"a".repeat(250)}@example.test`, ip: IP },
      { mailer, masterSecret: MASTER_SECRET }
    );
    assert.equal(result.body.message, GENERIC_MESSAGE);
    assert.equal(sent.length, 0);
  }));
