/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Creates an AES-256-GCM encrypted gzip snapshot of the local SQLite database for self-hosted TR VPS cron jobs
// and prunes snapshots older than BACKUP_RETENTION_DAYS (default 30 days).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { LocalSqliteD1Adapter } from "../src/lib/d1/sqlite-adapter.ts";
import {
  BACKUP_RETENTION_DAYS,
  backupKey,
  createSnapshot,
  encryptBackup,
} from "../src/lib/d1/backup-snapshot.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..");

export async function runLocalEncryptedBackup(options) {
  const now = options.now ?? new Date();
  const dbPath = path.resolve(options.dbPath);
  const backupDir = path.resolve(options.backupDir);

  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLITE_DB_NOT_FOUND:${dbPath}`);
  }

  const adapter = new LocalSqliteD1Adapter(dbPath);
  try {
    const snapshot = await createSnapshot(adapter, now);
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"));
    const sealed = await encryptBackup(new Uint8Array(gz), options.encryptionKey);

    const filename = path.basename(backupKey(now));
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const outPath = path.join(backupDir, filename);
    fs.writeFileSync(outPath, sealed, { mode: 0o600 });

    const cutoffMs = now.getTime() - BACKUP_RETENTION_DAYS * 86_400_000;
    let deletedCount = 0;
    for (const entry of fs.readdirSync(backupDir)) {
      if (!entry.endsWith(".json.gz.enc")) continue;
      const full = path.join(backupDir, entry);
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoffMs && full !== outPath) {
        fs.unlinkSync(full);
        deletedCount += 1;
      }
    }

    return {
      outPath,
      bytes: sealed.byteLength,
      deletedCount,
    };
  } finally {
    adapter.close();
  }
}

async function main() {
  const dbPath = process.env.SQLITE_DB_PATH || path.join(webDir, ".data", "local.db");
  const backupDir = process.env.BACKUP_DIR || path.join(webDir, "data", "backups", "sqlite");
  const encryptionKey = process.env.BACKUP_ENCRYPTION_KEY?.trim();
  if (!encryptionKey) {
    throw new Error("BACKUP_ENCRYPTION_KEY is required");
  }

  const result = await runLocalEncryptedBackup({ dbPath, backupDir, encryptionKey });
  console.log(`[SQLite Backup] Wrote ${result.outPath} (${result.bytes} bytes, pruned ${result.deletedCount})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error("[SQLite Backup] Failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
