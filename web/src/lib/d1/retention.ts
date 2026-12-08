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
  throttles: DAY_MS,
  // TTK m.82 / VUK m.253: commercial records are kept 10 years; afterwards the buyer's identity is anonymised.
  orders: 3653 * DAY_MS,
} as const;

// Columns cleared when an order's buyer is anonymised. Amounts, items, consent and PayTR reference stay for accounting.
export const ORDER_ANONYMIZE_SET_SQL = `customer_name = 'Anonim Müşteri',
           customer_email = 'anonim@silindi.invalid',
           customer_phone = '0000000000',
           customer_phone_digits = '',
           customer_id = NULL,
           shipping_address = 'KVKK kapsamında anonimleştirildi',
           shipping_city = '-',
           shipping_district = '-',
           shipping_postal_code = NULL,
           notes = NULL,
           return_request_json = NULL,
           encrypted_identity_number = NULL,
           billing_contact_name = NULL,
           billing_address = NULL,
           billing_city = NULL,
           billing_district = NULL`;

export function orderRetentionCutoffIso(nowMs: number): string {
  return new Date(nowMs - RETENTION_MS.orders).toISOString();
}

export interface RetentionPurgeResult {
  otpCodes: number;
  unverifiedCustomers: number;
  mailOutbox: number;
  auditLogs: number;
  captchaUsed: number;
  throttles: number;
  expiredOrders: number;
}

// Deletes rows past their retention window. Run nightly by the misbetyy-maintenance Worker (workers/maintenance).
export async function purgeExpiredPersonalData(
  db: D1Database,
  nowMs: number = Date.now()
): Promise<RetentionPurgeResult> {
  const otp = await db.prepare("DELETE FROM otp_codes WHERE created_at < ?").bind(nowMs - RETENTION_MS.otpCodes).run();
  // Throttle keys hold raw email and IP. Only unlocked keys whose failure window (at most 1 hour) ended a day ago are dropped.
  const throttles = await db
    .prepare("DELETE FROM throttles WHERE window_started_at < ? AND (locked_until IS NULL OR locked_until < ?)")
    .bind(nowMs - RETENTION_MS.throttles, nowMs)
    .run();
  const unverifiedCutoffIso = new Date(nowMs - RETENTION_MS.otpCodes).toISOString();
  const unverified = await db
    .prepare("DELETE FROM customers WHERE email_verified_at IS NULL AND anonymized_at IS NULL AND created_at < ?")
    .bind(unverifiedCutoffIso)
    .run();
  const mail = await db.prepare("DELETE FROM mail_outbox WHERE sent_at < ?").bind(nowMs - RETENTION_MS.mailOutbox).run();
  const audit = await db.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(nowMs - RETENTION_MS.auditLogs).run();
  // Spent or expired captcha nonces are only needed until the challenge expires.
  const captcha = await db.prepare("DELETE FROM captcha_used WHERE expires_at < ?").bind(nowMs).run();
  // Expired checkout holds carry customer identifiers (email/phone); drop them once expired.
  await db.prepare("DELETE FROM coupon_reservations WHERE expires_at <= ?").bind(nowMs).run();
  await db.prepare("DELETE FROM stock_reservations WHERE expires_at <= ?").bind(nowMs).run();
  const nowIso = new Date(nowMs).toISOString();
  const orders = await db
    .prepare(`UPDATE orders SET ${ORDER_ANONYMIZE_SET_SQL}, anonymized_at = ?, updated_at = ? WHERE anonymized_at IS NULL AND created_at < ?`)
    .bind(nowIso, nowIso, orderRetentionCutoffIso(nowMs))
    .run();

  return {
    otpCodes: Number(otp.meta.changes ?? 0),
    unverifiedCustomers: Number(unverified.meta.changes ?? 0),
    mailOutbox: Number(mail.meta.changes ?? 0),
    auditLogs: Number(audit.meta.changes ?? 0),
    captchaUsed: Number(captcha.meta.changes ?? 0),
    throttles: Number(throttles.meta.changes ?? 0),
    expiredOrders: Number(orders.meta.changes ?? 0),
  };
}

// Account erasure: replaces a deleted address in the side tables that keep it for their retention window.
export async function scrubEmailFromSideTables(db: D1Database, email: string, placeholder: string): Promise<void> {
  const normEmail = email.trim().toLowerCase();
  if (!normEmail) return;
  await db.prepare("UPDATE mail_outbox SET recipient = ? WHERE LOWER(recipient) = ?").bind(placeholder, normEmail).run();
  await db.prepare("UPDATE audit_logs SET email = ? WHERE LOWER(email) = ?").bind(placeholder, normEmail).run();
}
