/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { D1Database } from "./types.ts";

// Business tables in insert order (parents before children). Short-lived tables such as otp_codes,
// throttles, captcha_used, audit_logs and mail_outbox are left out on purpose: they are not needed to restore the shop.
export const BACKUP_TABLES = [
  "boutique_settings",
  "products",
  "product_stock",
  "customers",
  "admin_users",
  "orders",
  "order_items",
  "payment_audit",
  "payment_refunds",
] as const;

export const BACKUP_RETENTION_DAYS = 30;
export const BACKUP_PREFIX = "d1/";

export interface BackupSnapshot {
  version: 1;
  createdAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}

export async function createSnapshot(db: D1Database, now: Date = new Date()): Promise<BackupSnapshot> {
  const results = await db.batch<Record<string, unknown>>(
    BACKUP_TABLES.map((table) => db.prepare(`SELECT * FROM ${table}`))
  );
  const tables: Record<string, Record<string, unknown>[]> = {};
  BACKUP_TABLES.forEach((table, idx) => {
    tables[table] = results[idx]?.results ?? [];
  });
  return { version: 1, createdAt: now.toISOString(), tables };
}

export function backupKey(now: Date): string {
  return `${BACKUP_PREFIX}${now.toISOString().slice(0, 10)}.json.gz.enc`;
}

// Backups hold customer data and password hashes, so they are stored only as AES-256-GCM ciphertext.
// Layout: "MBK1" | 12-byte IV | ciphertext+tag. The key is 32 random bytes, base64, kept as a Worker secret.
const BACKUP_MAGIC = new TextEncoder().encode("MBK1");

async function importBackupKey(base64Key: string): Promise<CryptoKey> {
  const raw = Uint8Array.from(atob(base64Key.trim()), (c) => c.charCodeAt(0));
  if (raw.length !== 32) throw new Error("BACKUP_ENCRYPTION_KEY must be 32 bytes, base64 encoded");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptBackup(plain: Uint8Array, base64Key: string): Promise<Uint8Array> {
  const key = await importBackupKey(base64Key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain as BufferSource));
  const out = new Uint8Array(BACKUP_MAGIC.length + iv.length + cipher.length);
  out.set(BACKUP_MAGIC, 0);
  out.set(iv, BACKUP_MAGIC.length);
  out.set(cipher, BACKUP_MAGIC.length + iv.length);
  return out;
}

export async function decryptBackup(data: Uint8Array, base64Key: string): Promise<Uint8Array> {
  if (data.length < 4 + 12 + 16 || new TextDecoder().decode(data.subarray(0, 4)) !== "MBK1") {
    throw new Error("Not an encrypted misbetyy backup");
  }
  const key = await importBackupKey(base64Key);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.subarray(4, 16) as BufferSource }, key, data.subarray(16) as BufferSource));
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function quoteIdentifier(name: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`INVALID_SQL_IDENTIFIER:${name}`);
  }
  return `"${name}"`;
}

// Turns a snapshot back into SQL that replaces the business tables. Used by scripts/restoreD1Backup.mjs.
export function snapshotToSql(snapshot: BackupSnapshot): string {
  const lines: string[] = [];
  for (const table of [...BACKUP_TABLES].reverse()) {
    if (snapshot.tables[table]) lines.push(`DELETE FROM ${quoteIdentifier(table)};`);
  }
  for (const table of BACKUP_TABLES) {
    const quotedTable = quoteIdentifier(table);
    for (const row of snapshot.tables[table] ?? []) {
      const columns = Object.keys(row);
      if (columns.length === 0) continue;
      lines.push(
        `INSERT INTO ${quotedTable} (${columns.map(quoteIdentifier).join(", ")}) VALUES (${columns.map((c) => sqlValue(row[c])).join(", ")});`
      );
    }
  }
  return lines.join("\n") + "\n";
}

// Keys look like d1/YYYY-MM-DD.json.gz.enc (older plaintext ones end in .json.gz); anything older than the
// retention window is returned for deletion.
export function expiredBackupKeys(keys: string[], now: Date, days: number = BACKUP_RETENTION_DAYS): string[] {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return keys.filter((key) => {
    const match = /^d1\/(\d{4}-\d{2}-\d{2})\.json\.gz(\.enc)?$/.exec(key);
    return match !== null && Date.parse(`${match[1]}T00:00:00Z`) < cutoff;
  });
}
