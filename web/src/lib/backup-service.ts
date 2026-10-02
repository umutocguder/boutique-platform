/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Contact: umutocgdr@gmail.com
 *
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under proprietary software license terms.
 * Any unauthorized reproduction, transfer, or distribution is strictly prohibited.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BOUTIQUE_SETTINGS, DEFAULT_STORE_PRODUCTS } from './store-service.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, '../../');

export const BACKUP_DIR = path.join(WEB_ROOT, 'data', 'backups');
export const LATEST_BACKUP_PATH = path.join(BACKUP_DIR, 'boutique_latest_backup.json');
export const CHECKSUM_LOG_PATH = path.join(BACKUP_DIR, 'boutique_checksums.json');

export interface BackupMetadata {
  timestamp: string;
  productsCount: number;
  boutiqueName: string;
  sha256: string;
  fileSize: number;
  backupFile: string;
  latestBackupFile: string;
}

export function createBoutiqueBackup(customProducts = null, customSettings = null): BackupMetadata {
  const products = customProducts || DEFAULT_STORE_PRODUCTS;
  const settings = customSettings || DEFAULT_BOUTIQUE_SETTINGS;

  const data = {
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    boutique: settings,
    productsCount: products.length,
    products
  };

  const rawData = JSON.stringify(data, null, 2);

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const sha256 = crypto.createHash('sha256').update(rawData).digest('hex');
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  const timestampedPath = path.join(BACKUP_DIR, `boutique_backup_${dateStr}.json`);

  fs.writeFileSync(timestampedPath, rawData, 'utf-8');
  fs.writeFileSync(LATEST_BACKUP_PATH, rawData, 'utf-8');

  const metadata: BackupMetadata = {
    timestamp: new Date().toISOString(),
    productsCount: products.length,
    boutiqueName: settings.storeName || 'Miss Betyy',
    sha256,
    fileSize: Buffer.byteLength(rawData, 'utf-8'),
    backupFile: path.basename(timestampedPath),
    latestBackupFile: path.basename(LATEST_BACKUP_PATH)
  };

  let checksumLog: BackupMetadata[] = [];
  if (fs.existsSync(CHECKSUM_LOG_PATH)) {
    try {
      checksumLog = JSON.parse(fs.readFileSync(CHECKSUM_LOG_PATH, 'utf-8'));
      if (!Array.isArray(checksumLog)) checksumLog = [];
    } catch {
      checksumLog = [];
    }
  }

  checksumLog.unshift(metadata);
  if (checksumLog.length > 30) checksumLog = checksumLog.slice(0, 30);
  fs.writeFileSync(CHECKSUM_LOG_PATH, JSON.stringify(checksumLog, null, 2), 'utf-8');

  return metadata;
}

export function verifyBoutiqueBackupIntegrity(): boolean {
  if (!fs.existsSync(LATEST_BACKUP_PATH)) return false;

  try {
    const raw = fs.readFileSync(LATEST_BACKUP_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.products) && parsed.products.length > 0 && !!parsed.boutique;
  } catch {
    return false;
  }
}

export function restoreBoutiqueFromBackup() {
  if (!fs.existsSync(LATEST_BACKUP_PATH)) {
    throw new Error('Latest backup file does not exist');
  }

  const raw = fs.readFileSync(LATEST_BACKUP_PATH, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed.products) || parsed.products.length === 0) {
    throw new Error('Corrupted or empty backup file');
  }

  return {
    products: parsed.products,
    boutique: parsed.boutique
  };
}
