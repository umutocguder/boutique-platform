/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { purgeExpiredPersonalData, RETENTION_MS } from "../src/lib/d1/retention.ts";

const DAY = 24 * 60 * 60 * 1000;

test("Retention purge: removes rows past their window and keeps recent ones", async () => {
  const db = createTestD1Database();
  try {
    const now = Date.UTC(2026, 10, 18, 12, 0, 0);
    const old = now - 120 * DAY;
    const recent = now - 2 * DAY;

    const insertOtp = db.prepare(
      "INSERT INTO otp_codes (id, email, purpose, code_hash, attempts, expires_at, consumed_at, created_at) VALUES (?, ?, 'verify_email', 'h', 0, ?, NULL, ?)"
    );
    await insertOtp.bind("otp-old", "old@example.com", old, old).run();
    await insertOtp.bind("otp-new", "new@example.com", now + DAY, now).run();

    const insertMail = db.prepare(
      "INSERT INTO mail_outbox (id, recipient, subject, status, provider, error_message, sent_at) VALUES (?, ?, 's', 'sent', 'resend', NULL, ?)"
    );
    await insertMail.bind("mail-old", "old@example.com", old).run();
    await insertMail.bind("mail-new", "new@example.com", recent).run();

    const insertAudit = db.prepare("INSERT INTO audit_logs (id, event, email, ip, meta_json, created_at) VALUES (?, 'login', ?, '1.2.3.4', NULL, ?)");
    await insertAudit.bind("aud-old", "old@example.com", old).run();
    await insertAudit.bind("aud-new", "new@example.com", recent).run();

    const insertCaptcha = db.prepare("INSERT INTO captcha_used (nonce, expires_at) VALUES (?, ?)");
    await insertCaptcha.bind("nonce-expired", now - 1).run();
    await insertCaptcha.bind("nonce-live", now + 60_000).run();

    const oldIso = new Date(now - 2 * DAY).toISOString();
    const recentIso = new Date(now - 60_000).toISOString();
    const insertCust = db.prepare(
      "INSERT INTO customers (id, email, full_name, password_hash, password_salt, email_verified_at, saved_addresses_json, token_version, created_at, updated_at) VALUES (?, ?, 'Test', 'h', 's', ?, '[]', 0, ?, ?)"
    );
    await insertCust.bind("cust-unverified-old", "unv-old@example.com", null, oldIso, oldIso).run();
    await insertCust.bind("cust-verified-old", "ver-old@example.com", oldIso, oldIso, oldIso).run();
    await insertCust.bind("cust-unverified-new", "unv-new@example.com", null, recentIso, recentIso).run();

    const result = await purgeExpiredPersonalData(db, now);
    assert.deepEqual(result, {
      otpCodes: 1,
      unverifiedCustomers: 1,
      mailOutbox: 1,
      auditLogs: 1,
      captchaUsed: 1,
    });

    const count = async (sql: string) => {
      const row = await db.prepare(sql).first<{ n: number }>();
      return Number(row?.n ?? 0);
    };
    assert.equal(await count("SELECT COUNT(*) AS n FROM otp_codes WHERE id = 'otp-new'"), 1);
    assert.equal(await count("SELECT COUNT(*) AS n FROM mail_outbox WHERE id = 'mail-new'"), 1);
    assert.equal(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE id = 'aud-new'"), 1);
    assert.equal(await count("SELECT COUNT(*) AS n FROM captcha_used WHERE nonce = 'nonce-live'"), 1);
    assert.equal(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE id = 'aud-old'"), 0);
  } finally {
    db.close();
  }
});

test("Retention windows: audit and mail keep 90 days, OTP codes keep one day", () => {
  assert.equal(RETENTION_MS.auditLogs, 90 * DAY);
  assert.equal(RETENTION_MS.mailOutbox, 90 * DAY);
  assert.equal(RETENTION_MS.otpCodes, DAY);
});
