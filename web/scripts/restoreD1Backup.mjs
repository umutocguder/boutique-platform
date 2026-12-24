/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Turns a nightly backup (R2 misbetyy-backups, key d1/YYYY-MM-DD.json.gz.enc) into a SQL file that replaces
// the business tables. Encrypted backups need the key in BACKUP_ENCRYPTION_KEY (base64). Usage from web/:
//   npx wrangler r2 object get misbetyy-backups/d1/2026-12-05.json.gz.enc --remote --file /tmp/backup.enc
//   BACKUP_ENCRYPTION_KEY="$(cat ../.data/secrets/backup-encryption-key)" node scripts/restoreD1Backup.mjs /tmp/backup.enc /tmp/restore.sql
//   npx wrangler d1 execute misbetyy-db --remote --file /tmp/restore.sql   (only after checking the file)
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { snapshotToSql, decryptBackup, BACKUP_TABLES } from "../src/lib/d1/backup-snapshot.ts";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/restoreD1Backup.mjs <backup.json.gz> <out.sql>");
  process.exit(1);
}

let raw = new Uint8Array(readFileSync(input));
if (new TextDecoder().decode(raw.subarray(0, 4)) === "MBK1") {
  const key = process.env.BACKUP_ENCRYPTION_KEY;
  if (!key) {
    console.error("This backup is encrypted. Set BACKUP_ENCRYPTION_KEY to the base64 key.");
    process.exit(1);
  }
  raw = await decryptBackup(raw, key);
}
const isGzip = raw[0] === 0x1f && raw[1] === 0x8b;
const snapshot = JSON.parse(Buffer.from(isGzip ? gunzipSync(raw) : raw).toString("utf8"));
if (snapshot.version !== 1 || typeof snapshot.tables !== "object") {
  console.error("Not a misbetyy D1 backup file.");
  process.exit(1);
}

writeFileSync(output, snapshotToSql(snapshot), { mode: 0o600 });
console.log(`Backup from ${snapshot.createdAt}`);
for (const table of BACKUP_TABLES) console.log(`  ${table}: ${(snapshot.tables[table] || []).length} rows`);
console.log(`SQL written to ${output}`);
