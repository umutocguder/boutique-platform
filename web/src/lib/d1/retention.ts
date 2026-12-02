/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { D1Database } from "./types.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

// KVKK purpose limitation: side tables keep email and IP traces only for these windows.
export const RETENTION_MS = {
  otpCodes: DAY_MS,
  mailOutbox: 90 * DAY_MS,
  auditLogs: 90 * DAY_MS,
} as const;

export interface RetentionPurgeResult {
  otpCodes: number;
  unverifiedCustomers: number;
  mailOutbox: number;
  auditLogs: number;
  captchaUsed: number;
}

// Deletes rows past their retention window. Nothing calls this on a schedule yet; a cron trigger or protected endpoint must.
export async function purgeExpiredPersonalData(
  db: D1Database,
  nowMs: number = Date.now()
): Promise<RetentionPurgeResult> {
  const otp = await db.prepare("DELETE FROM otp_codes WHERE created_at < ?").bind(nowMs - RETENTION_MS.otpCodes).run();
  const unverifiedCutoffIso = new Date(nowMs - RETENTION_MS.otpCodes).toISOString();
  const unverified = await db
    .prepare("DELETE FROM customers WHERE email_verified_at IS NULL AND anonymized_at IS NULL AND created_at < ?")
    .bind(unverifiedCutoffIso)
    .run();
  const mail = await db.prepare("DELETE FROM mail_outbox WHERE sent_at < ?").bind(nowMs - RETENTION_MS.mailOutbox).run();
  const audit = await db.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(nowMs - RETENTION_MS.auditLogs).run();
  // Spent or expired captcha nonces are only needed until the challenge expires.
  const captcha = await db.prepare("DELETE FROM captcha_used WHERE expires_at < ?").bind(nowMs).run();

  return {
    otpCodes: Number(otp.meta.changes ?? 0),
    unverifiedCustomers: Number(unverified.meta.changes ?? 0),
    mailOutbox: Number(mail.meta.changes ?? 0),
    auditLogs: Number(audit.meta.changes ?? 0),
    captchaUsed: Number(captcha.meta.changes ?? 0),
  };
}
