import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import { hashPassword } from "../src/lib/auth/crypto.ts";
import {
  changeAdminPassword,
  completeAdminLogin,
  loginAdminWithPassword,
  resendAdminLoginCode,
  verifyAdminSessionFromToken,
} from "../src/lib/auth/admin-auth-service.ts";
import type { MailMessage, Mailer } from "../src/lib/auth/types.ts";

const MASTER_SECRET = "test-customer-master-secret-for-admin-login-2fa-0123456789";
const ADMIN_EMAIL = "admin@missbetyy.com";
const RECOVERY_EMAIL = "owner@example.test";
const OLD_PASSWORD = "EskiParola123";
const NEW_PASSWORD = "YeniParola4567";
const WRONG_PASSWORD = "YanlisParola1";
const IP = "203.0.113.9";
const TEN_MINUTES = 10 * 60 * 1000;
const TEST_ENV = {
  ADMIN_SESSION_SECRET: "test-admin-session-secret-for-login-2fa-0123456789",
  ADMIN_RECOVERY_EMAIL: RECOVERY_EMAIL as string | undefined,
  ALERT_EMAIL: undefined as string | undefined,
  NODE_ENV: undefined as string | undefined,
};

interface Deps {
  mailer: Mailer;
  masterSecret: string;
  now?: () => number;
}

function fakeMailer(): { sent: MailMessage[]; mailer: Mailer } {
  const sent: MailMessage[] = [];
  return { sent, mailer: { async send(message: MailMessage) { sent.push(message); } } };
}

function codeFrom(message: MailMessage): string {
  const match = message.text.match(/kodunuz: (\d{6})/);
  assert.ok(match, "the login email carries a 6 digit code");
  return match[1];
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

function passwordStep(password: string, deps: Deps) {
  return loginAdminWithPassword({ email: ADMIN_EMAIL, password, ip: IP }, deps);
}

// Password step that must succeed, returning the pending token it hands back.
async function pendingFor(password: string, deps: Deps): Promise<string> {
  const step = await passwordStep(password, deps);
  assert.equal(step.status, 200);
  assert.equal(step.sessionToken, undefined, "the password step never issues a session");
  return step.body.pendingToken as string;
}

// Full login: password step, then the most recently emailed code.
async function signIn(password: string, sent: MailMessage[], deps: Deps) {
  const pending = await pendingFor(password, deps);
  return completeAdminLogin({ pendingToken: pending, code: codeFrom(sent[sent.length - 1]), ip: IP }, deps);
}

test("the password alone never opens a session: a code goes to the recovery address", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };

    const wrong = await passwordStep(WRONG_PASSWORD, deps);
    assert.equal(wrong.status, 401);
    assert.equal(sent.length, 0, "a wrong password sends no code");

    const step = await passwordStep(OLD_PASSWORD, deps);
    assert.equal(step.status, 200);
    assert.equal(step.body.requiresCode, true);
    assert.equal(step.sessionToken, undefined);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, RECOVERY_EMAIL);
    assert.notEqual(sent[0].to, ADMIN_EMAIL);
    assert.match(sent[0].subject, /giriş doğrulama kodu/);

    const pending = step.body.pendingToken as string;
    assert.equal((await verifyAdminSessionFromToken(pending)).status, 401, "the pending token is not a session");
    assert.equal((await verifyAdminSessionFromToken(undefined)).status, 401);
  }));

test("a made-up code, an empty code or a forged pending token never opens the session", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    const pending = await pendingFor(OLD_PASSWORD, deps);
    const code = codeFrom(sent[0]);

    const noCode = await completeAdminLogin({ pendingToken: pending, code: "", ip: IP }, deps);
    assert.equal(noCode.status, 401);
    assert.equal(noCode.sessionToken, undefined);

    const forged = await completeAdminLogin({ pendingToken: "forged.token", code, ip: IP }, deps);
    assert.equal(forged.status, 401);
    assert.equal(forged.body.restart, true);
    assert.equal(forged.sessionToken, undefined);

    const tampered = pending.replace(/.$/, (c) => (c === "a" ? "b" : "a"));
    assert.equal((await completeAdminLogin({ pendingToken: tampered, code, ip: IP }, deps)).status, 401);

    // None of the refusals used up the real code, so the genuine pair still works.
    const done = await completeAdminLogin({ pendingToken: pending, code, ip: IP }, deps);
    assert.equal(done.status, 200);
  }));

test("happy path: password, then the emailed code, opens a session that verifies once", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    const pending = await pendingFor(OLD_PASSWORD, deps);
    const code = codeFrom(sent[0]);

    const done = await completeAdminLogin({ pendingToken: pending, code, ip: IP }, deps);
    assert.equal(done.status, 200);
    assert.equal(done.body.success, true);
    assert.ok(done.sessionToken, "the session cookie value is issued only after the code");
    assert.ok(done.maxAgeSeconds && done.maxAgeSeconds > 0);
    assert.equal((await verifyAdminSessionFromToken(done.sessionToken!)).status, 200);

    const replay = await completeAdminLogin({ pendingToken: pending, code, ip: IP }, deps);
    assert.equal(replay.status, 401, "a used code cannot open a second session");
    assert.equal(replay.sessionToken, undefined);
  }));

test("five wrong codes lock the login, and then even the right code and the password step are refused", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    const pending = await pendingFor(OLD_PASSWORD, deps);
    const code = codeFrom(sent[0]);
    const wrong = code === "000000" ? "111111" : "000000";

    for (let i = 1; i < 5; i++) {
      const attempt = await completeAdminLogin({ pendingToken: pending, code: wrong, ip: IP }, deps);
      assert.equal(attempt.status, 401, `wrong code ${i} is refused`);
    }
    const fifth = await completeAdminLogin({ pendingToken: pending, code: wrong, ip: IP }, deps);
    assert.equal(fifth.status, 429, "the fifth wrong code triggers the shared login lockout");
    assert.ok(fifth.headers?.["Retry-After"]);

    const right = await completeAdminLogin({ pendingToken: pending, code, ip: IP }, deps);
    assert.equal(right.status, 429);
    assert.equal(right.sessionToken, undefined);
    assert.equal((await passwordStep(OLD_PASSWORD, deps)).status, 429, "the password step shares the lockout");
  }));

test("an expired code is refused, and the pending token dies with it after ten minutes", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const start = Date.now();
    const pending = await pendingFor(OLD_PASSWORD, { mailer, masterSecret: MASTER_SECRET, now: () => start });
    const code = codeFrom(sent[0]);

    const late = await completeAdminLogin(
      { pendingToken: pending, code, ip: IP },
      { mailer, masterSecret: MASTER_SECRET, now: () => start + TEN_MINUTES + 1 }
    );
    assert.equal(late.status, 401);
    assert.equal(late.sessionToken, undefined);
  }));

test("a second password step inside the resend cooldown reuses the code already emailed", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    await pendingFor(OLD_PASSWORD, deps);
    const second = await pendingFor(OLD_PASSWORD, deps);
    assert.equal(sent.length, 1, "no extra email within the cooldown");

    const done = await completeAdminLogin({ pendingToken: second, code: codeFrom(sent[0]), ip: IP }, deps);
    assert.equal(done.status, 200);
  }));

test("resend is refused inside the cooldown, and a new code makes the previous one useless", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const start = Date.now();
    const at = (ms: number): Deps => ({ mailer, masterSecret: MASTER_SECRET, now: () => start + ms });
    const pending = await pendingFor(OLD_PASSWORD, at(0));
    const first = codeFrom(sent[0]);

    const early = await resendAdminLoginCode({ pendingToken: pending, ip: IP }, at(10_000));
    assert.equal(early.status, 429);
    assert.equal(sent.length, 1);

    const resent = await resendAdminLoginCode({ pendingToken: pending, ip: IP }, at(61_000));
    assert.equal(resent.status, 200);
    assert.equal(sent.length, 2);

    const stale = await completeAdminLogin({ pendingToken: pending, code: first, ip: IP }, at(62_000));
    assert.equal(stale.status, 401, "the earlier code was replaced");

    const done = await completeAdminLogin({ pendingToken: pending, code: codeFrom(sent[1]), ip: IP }, at(62_000));
    assert.equal(done.status, 200);
  }));

test("the pending token is bound to the token version: a reset or password change ends it", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    const store = new D1AuthStore();
    const pending = await pendingFor(OLD_PASSWORD, deps);
    const code = codeFrom(sent[0]);

    const admin = await store.findAdminByEmail(ADMIN_EMAIL);
    await store.bumpAdminTokenVersion(admin!.id);

    const refused = await completeAdminLogin({ pendingToken: pending, code, ip: IP }, deps);
    assert.equal(refused.status, 401);
    assert.equal(refused.body.restart, true);
    assert.equal(refused.sessionToken, undefined);
  }));

test("password change still works after the second factor, and it ends the old session", () =>
  withAdminDb({}, async () => {
    const { sent, mailer } = fakeMailer();
    const deps = { mailer, masterSecret: MASTER_SECRET };
    const oldToken = (await signIn(OLD_PASSWORD, sent, deps)).sessionToken!;

    const changed = await changeAdminPassword({
      token: oldToken,
      currentPassword: OLD_PASSWORD,
      newPassword: NEW_PASSWORD,
      ip: IP,
    });
    assert.equal(changed.status, 200);
    assert.equal((await verifyAdminSessionFromToken(oldToken)).status, 401);
    assert.equal((await passwordStep(NEW_PASSWORD, deps)).body.requiresCode, true);
  }));

test("without a recovery address production refuses the login, while local development skips the code", async () => {
  await withAdminDb({ NODE_ENV: "production", ADMIN_RECOVERY_EMAIL: undefined, ALERT_EMAIL: undefined }, async () => {
    const { sent, mailer } = fakeMailer();
    const refused = await passwordStep(OLD_PASSWORD, { mailer, masterSecret: MASTER_SECRET });
    assert.equal(refused.status, 503);
    assert.match(String(refused.body.error), /ADMIN_RECOVERY_EMAIL/);
    assert.equal(refused.sessionToken, undefined);
    assert.equal(sent.length, 0);
  });

  await withAdminDb({ ADMIN_RECOVERY_EMAIL: undefined, ALERT_EMAIL: undefined }, async () => {
    const { sent, mailer } = fakeMailer();
    const local = await passwordStep(OLD_PASSWORD, { mailer, masterSecret: MASTER_SECRET });
    assert.equal(local.status, 200);
    assert.ok(local.sessionToken, "outside production the session is issued directly");
    assert.equal(sent.length, 0);
  });
});
