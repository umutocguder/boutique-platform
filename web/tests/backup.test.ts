/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Contact: umutocgdr@gmail.com
 *
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under proprietary software license terms.
 * Any unauthorized reproduction, transfer, or distribution is strictly prohibited.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createBoutiqueBackup,
  verifyBoutiqueBackupIntegrity,
  restoreBoutiqueFromBackup,
  LATEST_BACKUP_PATH,
  CHECKSUM_LOG_PATH
} from '../src/lib/backup-service.ts';

test('Boutique Backup: createBoutiqueBackup generates verified snapshot and checksums', () => {
  const meta = createBoutiqueBackup();
  assert.ok(meta.sha256, 'SHA256 must be present');
  assert.ok(meta.productsCount > 0, 'Products count must be greater than zero');
  assert.ok(fs.existsSync(LATEST_BACKUP_PATH), 'Latest backup file must exist');
  assert.ok(fs.existsSync(CHECKSUM_LOG_PATH), 'Checksums log must exist');

  const content = fs.readFileSync(LATEST_BACKUP_PATH, 'utf-8');
  const computedHash = crypto.createHash('sha256').update(content).digest('hex');
  assert.strictEqual(computedHash, meta.sha256, 'SHA256 must match file content');
});

test('Boutique Backup: verifyBoutiqueBackupIntegrity validates active backup file', () => {
  const isValid = verifyBoutiqueBackupIntegrity();
  assert.strictEqual(isValid, true, 'Backup integrity should be valid');
});

test('Boutique Backup: restoreBoutiqueFromBackup parses and returns valid boutique data', () => {
  const restored = restoreBoutiqueFromBackup();
  assert.ok(Array.isArray(restored.products), 'Restored products must be an array');
  assert.ok(restored.products.length > 0, 'Restored products must not be empty');
  assert.ok(restored.boutique, 'Restored boutique settings must be present');
  assert.strictEqual(typeof restored.boutique.name, 'string');
});
