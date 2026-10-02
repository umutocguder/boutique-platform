/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Contact: umutocgdr@gmail.com
 *
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under proprietary software license terms.
 * Any unauthorized reproduction, transfer, or distribution is strictly prohibited.
 */

import { createBoutiqueBackup, verifyBoutiqueBackupIntegrity } from '../src/lib/backup-service.ts';

try {
  const meta = createBoutiqueBackup();
  const isValid = verifyBoutiqueBackupIntegrity();
  console.log(`[Boutique Backup Success] File: ${meta.backupFile}, Boutique: ${meta.boutiqueName}, Products: ${meta.productsCount}, Size: ${meta.fileSize} bytes, Verified: ${isValid}`);
} catch (err) {
  console.error('[Boutique Backup Error]:', err.message);
  process.exit(1);
}
