/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Nightly maintenance for misbetyy-db: an offsite snapshot to the private R2 bucket misbetyy-backups,
// 30-day backup rotation, and the KVKK retention purge. It has no HTTP route (workers_dev = false).
import { backupKey, createSnapshot, encryptBackup, expiredBackupKeys, BACKUP_PREFIX } from "../../src/lib/d1/backup-snapshot.ts";
import { purgeExpiredPersonalData } from "../../src/lib/d1/retention.ts";
import type { D1Database } from "../../src/lib/d1/types.ts";

interface R2ObjectLike {
  key: string;
}
interface R2BucketLike {
  put(key: string, value: ReadableStream | ArrayBuffer | Uint8Array, options?: Record<string, unknown>): Promise<unknown>;
  list(options: { prefix: string; cursor?: string }): Promise<{ objects: R2ObjectLike[]; truncated: boolean; cursor?: string }>;
  delete(keys: string[]): Promise<void>;
}
export interface MaintenanceEnv {
  DB: D1Database;
  BACKUP_BUCKET: R2BucketLike;
  // 32 random bytes, base64. Without it no backup is written: plaintext backups are never stored.
  BACKUP_ENCRYPTION_KEY?: string;
}

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function runMaintenance(env: MaintenanceEnv, now: Date = new Date()) {
  if (!env.BACKUP_ENCRYPTION_KEY) throw new Error("BACKUP_ENCRYPTION_KEY_MISSING");
  const snapshot = await createSnapshot(env.DB, now);
  const key = backupKey(now);
  const sealed = await encryptBackup(await gzip(JSON.stringify(snapshot)), env.BACKUP_ENCRYPTION_KEY);
  await env.BACKUP_BUCKET.put(key, sealed, {
    httpMetadata: { contentType: "application/octet-stream" },
    customMetadata: {
      rows: String(Object.values(snapshot.tables).reduce((sum, rows) => sum + rows.length, 0)),
    },
  });

  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.BACKUP_BUCKET.list({ prefix: BACKUP_PREFIX, cursor });
    keys.push(...page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  const expired = expiredBackupKeys(keys, now);
  if (expired.length > 0) await env.BACKUP_BUCKET.delete(expired);

  const purged = await purgeExpiredPersonalData(env.DB, now.getTime());
  return {
    key,
    tables: Object.fromEntries(Object.entries(snapshot.tables).map(([t, rows]) => [t, rows.length])),
    expired,
    purged,
  };
}

export default {
  async scheduled(_event: unknown, env: MaintenanceEnv, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil(
      runMaintenance(env).then(
        (result) => console.log("[maintenance] ok", JSON.stringify(result)),
        (error) => {
          console.error("[maintenance] failed", error);
          throw error;
        }
      )
    );
  },
};
