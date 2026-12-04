/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { snapshotToSql, expiredBackupKeys, decryptBackup, type BackupSnapshot } from "../src/lib/d1/backup-snapshot.ts";

const TEST_KEY = Buffer.alloc(32, 7).toString("base64");
import { runMaintenance } from "../workers/maintenance/index.ts";

const DAY = 24 * 60 * 60 * 1000;

function fakeBucket(existing: string[]) {
  const objects = new Map<string, Uint8Array>(existing.map((k) => [k, new Uint8Array()]));
  return {
    objects,
    async put(key: string, value: Uint8Array) {
      objects.set(key, value);
    },
    async list({ prefix }: { prefix: string }) {
      return { objects: [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false };
    },
    async delete(keys: string[]) {
      keys.forEach((k) => objects.delete(k));
    },
  };
}

test("Maintenance: writes a restorable snapshot, rotates old backups and purges expired personal data", async () => {
  const db = createTestD1Database();
  const restored = createTestD1Database();
  try {
    const now = new Date(Date.UTC(2026, 11, 1, 2, 0, 0));
    await db
      .prepare("INSERT INTO boutique_settings (id, settings_json, customized, updated_at) VALUES (?, ?, 1, ?)")
      .bind("b_test", JSON.stringify({ name: "Test's Butik" }), now.toISOString())
      .run();
    await db
      .prepare(
        "INSERT INTO otp_codes (id, email, purpose, code_hash, attempts, expires_at, consumed_at, created_at) VALUES ('otp-old', 'a@example.com', 'verify_email', 'h', 0, ?, NULL, ?)"
      )
      .bind(now.getTime() - 5 * DAY, now.getTime() - 5 * DAY)
      .run();

    const bucket = fakeBucket(["d1/2026-10-01.json.gz", "d1/2026-11-20.json.gz", "other/keep.txt"]);
    await assert.rejects(runMaintenance({ DB: db, BACKUP_BUCKET: bucket }, now), /BACKUP_ENCRYPTION_KEY_MISSING/);
    assert.ok(!bucket.objects.has("d1/2026-12-01.json.gz.enc"), "no plaintext fallback without a key");

    const result = await runMaintenance({ DB: db, BACKUP_BUCKET: bucket, BACKUP_ENCRYPTION_KEY: TEST_KEY }, now);

    assert.equal(result.key, "d1/2026-12-01.json.gz.enc");
    assert.deepEqual(result.expired, ["d1/2026-10-01.json.gz"]);
    assert.ok(bucket.objects.has("d1/2026-11-20.json.gz"));
    assert.ok(bucket.objects.has("other/keep.txt"));
    assert.equal(result.purged.otpCodes, 1);

    const stored = bucket.objects.get(result.key)!;
    assert.ok(!Buffer.from(stored).toString("latin1").includes("Test's Butik"), "stored backup is not readable plaintext");
    await assert.rejects(decryptBackup(stored, Buffer.alloc(32, 9).toString("base64")), "a wrong key cannot open it");
    const snapshot = JSON.parse(gunzipSync(await decryptBackup(stored, TEST_KEY)).toString("utf8")) as BackupSnapshot;
    assert.equal(snapshot.tables.boutique_settings.length, 1);
    assert.equal(snapshot.tables.otp_codes, undefined, "short-lived tables are not backed up");

    // Restore rehearsal: the SQL rebuilds the same rows in an empty database, quotes included.
    await restored.exec(snapshotToSql(snapshot));
    const row = await restored
      .prepare("SELECT settings_json FROM boutique_settings WHERE id = 'b_test'")
      .first<{ settings_json: string }>();
    assert.equal(JSON.parse(row!.settings_json).name, "Test's Butik");
  } finally {
    db.close();
    restored.close();
  }
});

test("Maintenance: only dated backup keys older than 30 days expire", () => {
  const now = new Date(Date.UTC(2026, 11, 1));
  assert.deepEqual(
    expiredBackupKeys(["d1/2026-10-31.json.gz", "d1/2026-11-01.json.gz", "d1/notes.json.gz", "d1/2026-12-01.json.gz"], now),
    ["d1/2026-10-31.json.gz"]
  );
});
