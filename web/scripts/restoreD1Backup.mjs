/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Turns a nightly backup (R2 misbetyy-backups, key d1/YYYY-MM-DD.json.gz) into a SQL file that replaces
// the business tables. Usage from web/:
//   npx wrangler r2 object get misbetyy-backups/d1/2026-12-01.json.gz --remote --file /tmp/backup.json.gz
//   node scripts/restoreD1Backup.mjs /tmp/backup.json.gz /tmp/restore.sql
//   npx wrangler d1 execute misbetyy-db --remote --file /tmp/restore.sql   (only after checking the file)
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { snapshotToSql, BACKUP_TABLES } from "../src/lib/d1/backup-snapshot.ts";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/restoreD1Backup.mjs <backup.json.gz> <out.sql>");
  process.exit(1);
}

const raw = readFileSync(input);
const snapshot = JSON.parse((input.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8"));
if (snapshot.version !== 1 || typeof snapshot.tables !== "object") {
  console.error("Not a misbetyy D1 backup file.");
  process.exit(1);
}

writeFileSync(output, snapshotToSql(snapshot), { mode: 0o600 });
console.log(`Backup from ${snapshot.createdAt}`);
for (const table of BACKUP_TABLES) console.log(`  ${table}: ${(snapshot.tables[table] || []).length} rows`);
console.log(`SQL written to ${output}`);
