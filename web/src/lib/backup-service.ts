/**
 * Created by 11Hopem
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

// The backup directory is a parameter so tests can write to a temporary folder instead of the tracked backups.
export function createBoutiqueBackup(
  customProducts = null,
  customSettings = null,
  backupDir: string = BACKUP_DIR
): BackupMetadata {
  const latestBackupPath = path.join(backupDir, path.basename(LATEST_BACKUP_PATH));
  const checksumLogPath = path.join(backupDir, path.basename(CHECKSUM_LOG_PATH));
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

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const sha256 = crypto.createHash('sha256').update(rawData).digest('hex');
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  const timestampedPath = path.join(backupDir, `boutique_backup_${dateStr}.json`);

  fs.writeFileSync(timestampedPath, rawData, 'utf-8');
  fs.writeFileSync(latestBackupPath, rawData, 'utf-8');

  const metadata: BackupMetadata = {
    timestamp: new Date().toISOString(),
    productsCount: products.length,
    boutiqueName: settings.name || 'Miss Betyy',
    sha256,
    fileSize: Buffer.byteLength(rawData, 'utf-8'),
    backupFile: path.basename(timestampedPath),
    latestBackupFile: path.basename(latestBackupPath)
  };

  let checksumLog: BackupMetadata[] = [];
  if (fs.existsSync(checksumLogPath)) {
    try {
      checksumLog = JSON.parse(fs.readFileSync(checksumLogPath, 'utf-8'));
      if (!Array.isArray(checksumLog)) checksumLog = [];
    } catch {
      checksumLog = [];
    }
  }

  checksumLog.unshift(metadata);
  if (checksumLog.length > 30) checksumLog = checksumLog.slice(0, 30);
  fs.writeFileSync(checksumLogPath, JSON.stringify(checksumLog, null, 2), 'utf-8');

  return metadata;
}

export function verifyBoutiqueBackupIntegrity(backupDir: string = BACKUP_DIR): boolean {
  const latestBackupPath = path.join(backupDir, path.basename(LATEST_BACKUP_PATH));
  if (!fs.existsSync(latestBackupPath)) return false;

  try {
    const raw = fs.readFileSync(latestBackupPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!(Array.isArray(parsed.products) && parsed.products.length > 0 && !!parsed.boutique)) return false;
    // The newest checksum-log entry must describe exactly this file, so an edited or swapped backup fails.
    const checksumLog = JSON.parse(fs.readFileSync(path.join(backupDir, path.basename(CHECKSUM_LOG_PATH)), 'utf-8'));
    const newest = Array.isArray(checksumLog) ? checksumLog[0] : undefined;
    return newest?.sha256 === crypto.createHash('sha256').update(raw).digest('hex');
  } catch {
    return false;
  }
}

export function restoreBoutiqueFromBackup(backupDir: string = BACKUP_DIR) {
  const latestBackupPath = path.join(backupDir, path.basename(LATEST_BACKUP_PATH));
  if (!fs.existsSync(latestBackupPath)) {
    throw new Error('Latest backup file does not exist');
  }

  const raw = fs.readFileSync(latestBackupPath, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed.products) || parsed.products.length === 0) {
    throw new Error('Corrupted or empty backup file');
  }

  return {
    products: parsed.products,
    boutique: parsed.boutique
  };
}
