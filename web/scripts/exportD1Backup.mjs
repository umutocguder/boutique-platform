/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Exports customer, order and payment tables from D1 into a gitignored folder with `wrangler d1 export`.
// Default is --remote (production data, needs a Cloudflare login or CLOUDFLARE_API_TOKEN). Pass --local to export the
// local dev database. Not run by prebuild and not scheduled: the audit report lists scheduling and offsite storage.
// The output is plaintext customer data, so it is written with 0600 permissions and must be encrypted before it leaves
// this machine.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..");
const outDir = path.join(webDir, "data/backups/d1");
const wranglerBin = path.join(webDir, "node_modules/.bin/wrangler");

export const DATABASE_NAME = "misbetyy-db";
export const BACKUP_TABLES = ["customers", "orders", "order_items", "payment_audit", "payment_refunds", "mail_outbox"];

export function buildExportArgs(outFile, source = "--remote") {
  const tableArgs = BACKUP_TABLES.flatMap((table) => ["--table", table]);
  return ["d1", "export", DATABASE_NAME, source, "--output", outFile, ...tableArgs];
}

function main() {
  const source = process.argv.includes("--local") ? "--local" : "--remote";
  fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = path.join(outDir, `d1-${DATABASE_NAME}-${stamp}.sql`);

  execFileSync(wranglerBin, buildExportArgs(outFile, source), { cwd: webDir, stdio: "inherit" });
  fs.chmodSync(outFile, 0o600);
  console.log(`[D1 Backup] Wrote ${outFile}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
