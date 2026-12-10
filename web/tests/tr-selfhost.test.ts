/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { getD1Database } from "../src/lib/runtime-env.ts";
import { readMediaObject, storeMediaObject } from "../src/lib/media-store.ts";
import { buildContentSecurityPolicy } from "../src/lib/security-headers.ts";
import { decryptBackup } from "../src/lib/d1/backup-snapshot.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { isInternalCaptchaChallengeRouteEnabled, verifyAdminHumanCheck } from "../src/lib/auth/human-check.ts";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import { CapturingMailer } from "./helpers/memory-store.ts";
import { runLocalEncryptedBackup } from "../scripts/backupSqlite.mjs";

const PNG_1X1_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

test("Self-hosted storage: production mode still fails closed without explicit self-hosted config", async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSelfHosted = process.env.SELF_HOSTED_STORAGE;
  const prevDbPath = process.env.SQLITE_DB_PATH;
  const prevMediaDir = process.env.MEDIA_STORAGE_DIR;

  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.SELF_HOSTED_STORAGE;
    delete process.env.SQLITE_DB_PATH;
    delete process.env.MEDIA_STORAGE_DIR;

    await assert.rejects(() => getD1Database(), /D1_BINDING_MISSING/);
    await assert.rejects(
      () =>
        storeMediaObject({
          folder: "products",
          bytes: PNG_1X1_BYTES,
          contentType: "image/png",
          extension: "png",
        }),
      /R2_BINDING_MISSING/
    );
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevSelfHosted !== undefined) process.env.SELF_HOSTED_STORAGE = prevSelfHosted;
    if (prevDbPath !== undefined) process.env.SQLITE_DB_PATH = prevDbPath;
    if (prevMediaDir !== undefined) process.env.MEDIA_STORAGE_DIR = prevMediaDir;
  }
});

test("Self-hosted storage: production mode runs SQLite, local media, and encrypted backup when configured", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-tr-selfhost-"));
  const dbPath = path.join(tmpDir, "store.db");
  const mediaDir = path.join(tmpDir, "media");
  const backupDir = path.join(tmpDir, "backups");
  const backupKeyB64 = Buffer.alloc(32, 7).toString("base64");

  const prevNodeEnv = process.env.NODE_ENV;
  const prevSelfHosted = process.env.SELF_HOSTED_STORAGE;
  const prevDbPath = process.env.SQLITE_DB_PATH;
  const prevMediaDir = process.env.MEDIA_STORAGE_DIR;

  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.SELF_HOSTED_STORAGE = "1";
    process.env.SQLITE_DB_PATH = dbPath;
    process.env.MEDIA_STORAGE_DIR = mediaDir;

    const db = await getD1Database();
    const tablesRes = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
      .all<{ name: string }>();
    assert.equal(tablesRes.results?.[0]?.name, "orders");

    const stored = await storeMediaObject({
      folder: "products",
      bytes: PNG_1X1_BYTES,
      contentType: "image/png",
      extension: "png",
    });
    assert.equal(stored.storage, "local");
    const loaded = await readMediaObject(stored.key);
    assert.ok(loaded);
    assert.equal(loaded.contentType, "image/png");
    assert.deepEqual(Array.from(loaded.bytes), Array.from(PNG_1X1_BYTES));

    const backupRes = await runLocalEncryptedBackup({
      dbPath,
      backupDir,
      encryptionKey: backupKeyB64,
    });
    assert.ok(fs.existsSync(backupRes.outPath));
    const decryptedGz = await decryptBackup(fs.readFileSync(backupRes.outPath), backupKeyB64);
    const parsed = JSON.parse(zlib.gunzipSync(decryptedGz).toString("utf8"));
    assert.equal(parsed.version, 1);
    assert.ok(Array.isArray(parsed.tables.orders));
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevSelfHosted === undefined) delete process.env.SELF_HOSTED_STORAGE;
    else process.env.SELF_HOSTED_STORAGE = prevSelfHosted;
    if (prevDbPath === undefined) delete process.env.SQLITE_DB_PATH;
    else process.env.SQLITE_DB_PATH = prevDbPath;
    if (prevMediaDir === undefined) delete process.env.MEDIA_STORAGE_DIR;
    else process.env.MEDIA_STORAGE_DIR = prevMediaDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("CSP omits cloudflareinsights.com unless explicitly enabled, and drops Turnstile in internal mode", () => {
  const defaultCsp = buildContentSecurityPolicy("/");
  assert.doesNotMatch(defaultCsp, /cloudflareinsights\.com/);
  assert.match(defaultCsp, /challenges\.cloudflare\.com/);

  const prevCaptchaProvider = process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER;
  try {
    process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = "internal";
    const trCsp = buildContentSecurityPolicy("/");
    assert.doesNotMatch(trCsp, /challenges\.cloudflare\.com/);
    assert.doesNotMatch(trCsp, /cloudflareinsights\.com/);
  } finally {
    if (prevCaptchaProvider === undefined) delete process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER;
    else process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = prevCaptchaProvider;
  }
});

function solveQuestion(question: string): string {
  const match = /^(\d+)\s*([+\-×])\s*(\d+)$/.exec(question.trim());
  assert.ok(match, `Unexpected captcha question: ${question}`);
  const left = Number(match[1]);
  const op = match[2];
  const right = Number(match[3]);
  if (op === "+") return String(left + right);
  if (op === "-") return String(left - right);
  return String(left * right);
}

test("Internal CAPTCHA mode works single-use for customer & admin auth without Turnstile", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  const prevProvider = process.env.CAPTCHA_PROVIDER;
  const prevSecret = process.env.CUSTOMER_SESSION_SECRET;
  const mailer = new CapturingMailer();

  try {
    process.env.CAPTCHA_PROVIDER = "internal";
    process.env.CUSTOMER_SESSION_SECRET = "selfhosted-tr-test-secret-minimum-32-chars!!";

    const service = createAuthService({
      store: new D1AuthStore(),
      mailer,
      masterSecret: process.env.CUSTOMER_SESSION_SECRET,
      requireCaptcha: true,
    });

    const challenge = service.captcha();
    const answer = solveQuestion(challenge.question);
    const encodedToken = `internal:${challenge.token}:${answer}`;

    const regOk = await service.register({
      fullName: "Elif Demir",
      email: "elif@example.com",
      password: "Password123!",
      passwordConfirm: "Password123!",
      ip: "203.0.113.42",
      captchaToken: encodedToken,
    });
    assert.equal(regOk.status, 200);

    // Replay of the same internal challenge fails
    const regReplay = await service.register({
      fullName: "Elif Demir 2",
      email: "elif2@example.com",
      password: "Password123!",
      passwordConfirm: "Password123!",
      ip: "203.0.113.42",
      captchaToken: encodedToken,
    });
    assert.equal(regReplay.status, 400);

    // Admin human check supports internal single-use challenges too
    const adminChallenge = service.captcha();
    const adminEncoded = `internal:${adminChallenge.token}:${solveQuestion(adminChallenge.question)}`;
    assert.equal(
      await verifyAdminHumanCheck({
        captchaToken: adminEncoded,
        expectedAction: "admin_login",
        ip: "203.0.113.42",
      }),
      true
    );
    assert.equal(
      await verifyAdminHumanCheck({
        captchaToken: adminEncoded,
        expectedAction: "admin_login",
        ip: "203.0.113.42",
      }),
      false
    );

    // /api/auth/captcha route gate obeys CAPTCHA_PROVIDER in production
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      assert.equal(isInternalCaptchaChallengeRouteEnabled(), true);

      delete process.env.CAPTCHA_PROVIDER;
      assert.equal(isInternalCaptchaChallengeRouteEnabled(), false);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
  } finally {
    if (prevProvider === undefined) delete process.env.CAPTCHA_PROVIDER;
    else process.env.CAPTCHA_PROVIDER = prevProvider;
    if (prevSecret === undefined) delete process.env.CUSTOMER_SESSION_SECRET;
    else process.env.CUSTOMER_SESSION_SECRET = prevSecret;
    setTestD1Database(null);
    db.close();
  }
});
