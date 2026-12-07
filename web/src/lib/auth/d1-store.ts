/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CustomerAddress } from "../../types/index.ts";
import { getD1Database } from "../runtime-env.ts";
import { scrubEmailFromSideTables } from "../d1/retention.ts";
import { randomId } from "./crypto.ts";
import { EmailTakenError, throttleLockMs } from "./types.ts";
import type {
  AuditEntry,
  AuthStore,
  CustomerPatch,
  CustomerRecord,
  OtpPurpose,
  OtpRecord,
  ThrottleState,
} from "./types.ts";

interface CustomerRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  password_salt: string;
  email_verified_at: string | null;
  saved_addresses_json: string;
  token_version: number;
  last_login_at: string | null;
  anonymized_at: string | null;
  created_at: string;
}

interface OtpRow {
  id: string;
  email: string;
  purpose: OtpPurpose;
  code_hash: string;
  pending_full_name?: string | null;
  pending_password_hash?: string | null;
  pending_password_salt?: string | null;
  attempts: number;
  expires_at: number;
  consumed_at: number | null;
  created_at: number;
}

interface ThrottleRow {
  key: string;
  failures: number;
  window_started_at: number;
  locked_until: number | null;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  fullName: string;
  role: string;
  passwordHash: string;
  passwordSalt: string;
  tokenVersion: number;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  password_hash: string;
  password_salt: string;
  token_version: number;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

function hydrateCustomer(row: CustomerRow): CustomerRecord {
  let savedAddresses: CustomerAddress[] = [];
  try {
    const parsed = JSON.parse(row.saved_addresses_json);
    if (Array.isArray(parsed)) savedAddresses = parsed;
  } catch {
    savedAddresses = [];
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    emailVerifiedAt: row.email_verified_at,
    savedAddresses,
    tokenVersion: Number(row.token_version) || 0,
    lastLoginAt: row.last_login_at,
    anonymizedAt: row.anonymized_at,
    createdAt: row.created_at,
  };
}

function hydrateAdmin(row: AdminUserRow): AdminUserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    tokenVersion: Number(row.token_version) || 0,
    isActive: row.is_active === 1,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

export class D1AuthStore implements AuthStore {
  async findCustomerByEmail(email: string): Promise<CustomerRecord | null> {
    const db = await getD1Database();
    const cleanEmail = email.trim().toLowerCase();
    const row = await db
      .prepare("SELECT * FROM customers WHERE email = ? LIMIT 1")
      .bind(cleanEmail)
      .first<CustomerRow>();
    return row ? hydrateCustomer(row) : null;
  }

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    const db = await getD1Database();
    const row = await db
      .prepare("SELECT * FROM customers WHERE id = ? LIMIT 1")
      .bind(id)
      .first<CustomerRow>();
    return row ? hydrateCustomer(row) : null;
  }

  async createCustomer(input: {
    email: string;
    fullName: string;
    passwordHash: string;
    passwordSalt: string;
  }): Promise<CustomerRecord> {
    const db = await getD1Database();
    const cleanEmail = input.email.trim().toLowerCase();
    const id = `cust-${randomId(12)}`;
    const now = new Date().toISOString();

    try {
      await db
        .prepare(
          `INSERT INTO customers (
            id, email, full_name, password_hash, password_salt, email_verified_at,
            saved_addresses_json, token_version, last_login_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, NULL, '[]', 0, NULL, ?, ?)`
        )
        .bind(id, cleanEmail, input.fullName, input.passwordHash, input.passwordSalt, now, now)
        .run();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (/UNIQUE constraint failed/i.test(msg)) {
        throw new EmailTakenError();
      }
      throw error;
    }

    return {
      id,
      email: cleanEmail,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      emailVerifiedAt: null,
      savedAddresses: [],
      tokenVersion: 0,
      lastLoginAt: null,
      createdAt: now,
    };
  }

  async updateCustomer(id: string, patch: CustomerPatch): Promise<void> {
    const db = await getD1Database();
    const sets: string[] = [];
    const params: unknown[] = [];

    if (patch.fullName !== undefined) {
      sets.push("full_name = ?");
      params.push(patch.fullName);
    }
    if (patch.passwordHash !== undefined) {
      sets.push("password_hash = ?");
      params.push(patch.passwordHash);
    }
    if (patch.passwordSalt !== undefined) {
      sets.push("password_salt = ?");
      params.push(patch.passwordSalt);
    }
    if (patch.emailVerifiedAt !== undefined) {
      sets.push("email_verified_at = ?");
      params.push(patch.emailVerifiedAt);
    }
    if (patch.savedAddresses !== undefined) {
      sets.push("saved_addresses_json = ?");
      params.push(JSON.stringify(patch.savedAddresses));
    }
    if (patch.lastLoginAt !== undefined) {
      sets.push("last_login_at = ?");
      params.push(patch.lastLoginAt);
    }

    if (sets.length === 0) return;

    sets.push("updated_at = ?");
    params.push(new Date().toISOString());
    params.push(id);

    await db.prepare(`UPDATE customers SET ${sets.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  async anonymizeCustomer(id: string, email: string): Promise<void> {
    const db = await getD1Database();
    const now = new Date().toISOString();
    const anonymizedEmail = `deleted_${id}@anonymized.local`;

    // Side tables first: if this fails the account is still intact and the deletion can be retried.
    await scrubEmailFromSideTables(db, email, anonymizedEmail);
    const normEmail = email.trim().toLowerCase();
    await db
      .prepare("DELETE FROM coupon_reservations WHERE customer_id = ? OR LOWER(customer_email) = ?")
      .bind(id, normEmail)
      .run();
    if (normEmail) {
      await db
        .prepare("DELETE FROM throttles WHERE key IN (?, ?, ?)")
        .bind(`login:email:${normEmail}`, `verify:email:${normEmail}`, `reset:email:${normEmail}`)
        .run();
    }
    await db
      .prepare(
        `UPDATE customers
         SET email = ?,
             full_name = 'KVKK Kapsamında Anonim',
             password_hash = '',
             password_salt = '',
             email_verified_at = NULL,
             saved_addresses_json = '[]',
             token_version = token_version + 1,
             anonymized_at = ?,
             updated_at = ?
         WHERE id = ?`
      )
      .bind(anonymizedEmail, now, now, id)
      .run();
  }

  async bumpTokenVersion(id: string): Promise<number> {
    const db = await getD1Database();
    const now = new Date().toISOString();
    const row = await db
      .prepare(
        `UPDATE customers
         SET token_version = token_version + 1, updated_at = ?
         WHERE id = ?
         RETURNING token_version`
      )
      .bind(now, id)
      .first<{ token_version: number }>();

    return Number(row?.token_version ?? 0);
  }

  async createOtp(input: {
    email: string;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: number;
    pendingFullName?: string;
    pendingPasswordHash?: string;
    pendingPasswordSalt?: string;
  }): Promise<void> {
    const db = await getD1Database();
    const cleanEmail = input.email.trim().toLowerCase();
    const now = Date.now();
    const id = `otp-${randomId(10)}`;

    await db.batch([
      db
        .prepare(
          `UPDATE otp_codes
           SET consumed_at = ?
           WHERE email = ? AND purpose = ? AND consumed_at IS NULL`
        )
        .bind(now, cleanEmail, input.purpose),
      db
        .prepare(
          `INSERT INTO otp_codes (
             id, email, purpose, code_hash, pending_full_name, pending_password_hash, pending_password_salt,
             attempts, expires_at, consumed_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, ?)`
        )
        .bind(
          id,
          cleanEmail,
          input.purpose,
          input.codeHash,
          input.pendingFullName ?? null,
          input.pendingPasswordHash ?? null,
          input.pendingPasswordSalt ?? null,
          input.expiresAt,
          now
        ),
    ]);
  }

  async getLatestOtp(email: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
    const db = await getD1Database();
    const cleanEmail = email.trim().toLowerCase();
    const row = await db
      .prepare(
        `SELECT * FROM otp_codes
         WHERE email = ? AND purpose = ?
         ORDER BY created_at DESC, rowid DESC
         LIMIT 1`
      )
      .bind(cleanEmail, purpose)
      .first<OtpRow>();

    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      purpose: row.purpose,
      codeHash: row.code_hash,
      pendingFullName: row.pending_full_name ?? null,
      pendingPasswordHash: row.pending_password_hash ?? null,
      pendingPasswordSalt: row.pending_password_salt ?? null,
      attempts: Number(row.attempts) || 0,
      expiresAt: Number(row.expires_at),
      consumedAt: row.consumed_at !== null ? Number(row.consumed_at) : null,
      createdAt: Number(row.created_at),
    };
  }

  async bumpOtpAttempts(id: string): Promise<number> {
    const db = await getD1Database();
    const row = await db
      .prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ? RETURNING attempts")
      .bind(id)
      .first<{ attempts: number }>();
    return Number(row?.attempts ?? 0);
  }

  async consumeOtp(id: string): Promise<boolean> {
    const db = await getD1Database();
    const res = await db
      .prepare("UPDATE otp_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL")
      .bind(Date.now(), id)
      .run();
    return (res.meta.changes ?? 0) === 1;
  }

  async getThrottle(key: string): Promise<ThrottleState | null> {
    const db = await getD1Database();
    const row = await db
      .prepare("SELECT failures, locked_until FROM throttles WHERE key = ? LIMIT 1")
      .bind(key)
      .first<ThrottleRow>();
    if (!row) return null;
    return {
      failures: Number(row.failures) || 0,
      lockedUntil: row.locked_until !== null ? Number(row.locked_until) : null,
    };
  }

  async registerFailure(
    key: string,
    maxFailures: number,
    windowSeconds: number,
    lockSeconds: number
  ): Promise<ThrottleState> {
    const db = await getD1Database();
    const now = Date.now();
    const windowCutoff = now - windowSeconds * 1000;

    // The counter is bumped in one UPDATE, so parallel requests each get their own failure number.
    await db
      .prepare("INSERT OR IGNORE INTO throttles (key, failures, window_started_at, locked_until) VALUES (?, 0, 0, NULL)")
      .bind(key)
      .run();
    const row = await db
      .prepare(
        `UPDATE throttles
         SET failures = CASE WHEN window_started_at >= ? THEN failures + 1 ELSE 1 END,
             window_started_at = CASE WHEN window_started_at >= ? THEN window_started_at ELSE ? END
         WHERE key = ?
         RETURNING failures, locked_until`
      )
      .bind(windowCutoff, windowCutoff, now, key)
      .first<{ failures: number; locked_until: number | null }>();

    const failures = Number(row?.failures ?? 1);
    let lockedUntil = row?.locked_until != null ? Number(row.locked_until) : null;
    if (failures >= maxFailures) {
      const candidate = now + throttleLockMs(failures, maxFailures, windowSeconds, lockSeconds);
      // Only ever extend a lock, so a slower concurrent writer cannot shorten it.
      await db
        .prepare("UPDATE throttles SET locked_until = ? WHERE key = ? AND (locked_until IS NULL OR locked_until < ?)")
        .bind(candidate, key, candidate)
        .run();
      lockedUntil = Math.max(lockedUntil ?? 0, candidate);
    }

    return { failures, lockedUntil };
  }

  async clearThrottle(key: string): Promise<void> {
    const db = await getD1Database();
    await db.prepare("DELETE FROM throttles WHERE key = ?").bind(key).run();
  }

  async markCaptchaUsed(nonce: string, expiresAt: number): Promise<boolean> {
    const db = await getD1Database();
    // Drop expired nonces so the table stays bounded by the challenge TTL.
    await db.prepare("DELETE FROM captcha_used WHERE expires_at < ?").bind(Date.now()).run();
    const res = await db
      .prepare("INSERT OR IGNORE INTO captcha_used (nonce, expires_at) VALUES (?, ?)")
      .bind(nonce, expiresAt)
      .run();
    return (res.meta.changes ?? 0) === 1;
  }

  async writeAudit(entry: AuditEntry): Promise<void> {
    const db = await getD1Database();
    await db
      .prepare(
        `INSERT INTO audit_logs (id, event, email, ip, meta_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `aud-${randomId(8)}`,
        entry.event,
        entry.email ?? null,
        entry.ip ?? null,
        entry.meta ? JSON.stringify(entry.meta) : null,
        Date.now()
      )
      .run();
  }

  async findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
    const db = await getD1Database();
    const cleanEmail = email.trim().toLowerCase();
    const row = await db
      .prepare("SELECT * FROM admin_users WHERE email = ? LIMIT 1")
      .bind(cleanEmail)
      .first<AdminUserRow>();
    return row ? hydrateAdmin(row) : null;
  }

  async findAdminById(id: string): Promise<AdminUserRecord | null> {
    const db = await getD1Database();
    const row = await db
      .prepare("SELECT * FROM admin_users WHERE id = ? LIMIT 1")
      .bind(id)
      .first<AdminUserRow>();
    return row ? hydrateAdmin(row) : null;
  }

  async upsertAdminUser(input: {
    id?: string;
    email: string;
    fullName: string;
    role?: string;
    passwordHash: string;
    passwordSalt: string;
  }): Promise<AdminUserRecord> {
    const db = await getD1Database();
    const cleanEmail = input.email.trim().toLowerCase();
    const id = input.id || `adm-${randomId(10)}`;
    const role = input.role || "owner";
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO admin_users (
          id, email, full_name, role, password_hash, password_salt, token_version, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?)
        ON CONFLICT(email) DO UPDATE SET
          full_name = excluded.full_name,
          role = excluded.role,
          password_hash = excluded.password_hash,
          password_salt = excluded.password_salt,
          is_active = 1,
          updated_at = excluded.updated_at`
      )
      .bind(id, cleanEmail, input.fullName, role, input.passwordHash, input.passwordSalt, now, now)
      .run();

    const saved = await this.findAdminByEmail(cleanEmail);
    if (!saved) {
      throw new Error("ADMIN_USER_PERSIST_FAILED");
    }
    return saved;
  }

  async updateAdminLastLogin(id: string): Promise<void> {
    const db = await getD1Database();
    const now = new Date().toISOString();
    await db
      .prepare("UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?")
      .bind(now, now, id)
      .run();
  }

  async bumpAdminTokenVersion(id: string): Promise<number> {
    const db = await getD1Database();
    const now = new Date().toISOString();
    const row = await db
      .prepare(
        "UPDATE admin_users SET token_version = token_version + 1, updated_at = ? WHERE id = ? RETURNING token_version"
      )
      .bind(now, id)
      .first<{ token_version: number }>();
    return Number(row?.token_version ?? 0);
  }

  // Re-stores the same password under the current hash format; does not bump tokenVersion, so sessions stay valid.
  async upgradeAdminPasswordHash(id: string, passwordHash: string, passwordSalt: string): Promise<void> {
    const db = await getD1Database();
    await db
      .prepare("UPDATE admin_users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?")
      .bind(passwordHash, passwordSalt, new Date().toISOString(), id)
      .run();
  }

  async updateAdminPassword(
    id: string,
    passwordHash: string,
    passwordSalt: string
  ): Promise<number> {
    const db = await getD1Database();
    const now = new Date().toISOString();
    const row = await db
      .prepare(
        `UPDATE admin_users
         SET password_hash = ?, password_salt = ?, token_version = token_version + 1, updated_at = ?
         WHERE id = ?
         RETURNING token_version`
      )
      .bind(passwordHash, passwordSalt, now, id)
      .first<{ token_version: number }>();
    return Number(row?.token_version ?? 0);
  }
}
