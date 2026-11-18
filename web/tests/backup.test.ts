/**
 * Created by 11Hopem
 * Contact: umutocgdr@gmail.com
 *
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under proprietary software license terms.
 * Any unauthorized reproduction, transfer, or distribution is strictly prohibited.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createBoutiqueBackup,
  verifyBoutiqueBackupIntegrity,
  restoreBoutiqueFromBackup
} from '../src/lib/backup-service.ts';

// Every test writes to its own temporary folder, so the tracked web/data/backups files are never rewritten.
function makeBackupDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'boutique-backup-test-'));
}

test('Boutique Backup: createBoutiqueBackup generates verified snapshot and checksums', () => {
  const dir = makeBackupDir();
  const latestPath = path.join(dir, 'boutique_latest_backup.json');
  const checksumPath = path.join(dir, 'boutique_checksums.json');
  const meta = createBoutiqueBackup(null, null, dir);
  assert.ok(meta.sha256, 'SHA256 must be present');
  assert.ok(meta.productsCount > 0, 'Products count must be greater than zero');
  assert.ok(fs.existsSync(latestPath), 'Latest backup file must exist');
  assert.ok(fs.existsSync(checksumPath), 'Checksums log must exist');

  const content = fs.readFileSync(latestPath, 'utf-8');
  const computedHash = crypto.createHash('sha256').update(content).digest('hex');
  assert.strictEqual(computedHash, meta.sha256, 'SHA256 must match file content');
});

test('Boutique Backup: verifyBoutiqueBackupIntegrity validates active backup file', () => {
  const dir = makeBackupDir();
  createBoutiqueBackup(null, null, dir);
  const isValid = verifyBoutiqueBackupIntegrity(dir);
  assert.strictEqual(isValid, true, 'Backup integrity should be valid');
});

test('Boutique Backup: verifyBoutiqueBackupIntegrity rejects a backup edited after it was written', () => {
  const dir = makeBackupDir();
  createBoutiqueBackup(null, null, dir);
  const latestPath = path.join(dir, 'boutique_latest_backup.json');
  const tampered = JSON.parse(fs.readFileSync(latestPath, 'utf-8'));
  tampered.boutique.name = 'Edited outside the backup job';
  fs.writeFileSync(latestPath, JSON.stringify(tampered, null, 2), 'utf-8');
  assert.strictEqual(verifyBoutiqueBackupIntegrity(dir), false, 'Edited backup must fail the sha256 check');
});

test('Boutique Backup: restoreBoutiqueFromBackup parses and returns valid boutique data', () => {
  const dir = makeBackupDir();
  createBoutiqueBackup(null, null, dir);
  const restored = restoreBoutiqueFromBackup(dir);
  assert.ok(Array.isArray(restored.products), 'Restored products must be an array');
  assert.ok(restored.products.length > 0, 'Restored products must not be empty');
  assert.ok(restored.boutique, 'Restored boutique settings must be present');
  assert.strictEqual(typeof restored.boutique.name, 'string');
});
