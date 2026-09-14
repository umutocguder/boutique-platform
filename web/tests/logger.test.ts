/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryLogger } from '../src/telemetry/logger.ts';
import { FIREBASE_ECOSYSTEM_CONFIG } from '../src/telemetry/firebaseConfig.ts';

test('FIREBASE_ECOSYSTEM_CONFIG targets umutocguder@gmail.com and hopem-software-cloud', () => {
  assert.equal(FIREBASE_ECOSYSTEM_CONFIG.account, 'umutocguder@gmail.com');
  assert.equal(FIREBASE_ECOSYSTEM_CONFIG.projectId, 'hopem-software-cloud');
});

test('TelemetryLogger logs info, error and handles local storage safely', () => {
  const logger = new TelemetryLogger({ appName: 'boutique-test' });
  const entry = logger.info('Product order initiated', { productId: 'prod-456' });
  assert.equal(entry?.level, 'INFO');
  assert.equal(entry?.appName, 'boutique-test');

  const crash = logger.crash('Checkout crash');
  assert.equal(crash?.level, 'CRASH');
  assert.equal(logger.inMemoryBuffer.length, 2);

  assert.doesNotThrow(() => {
    logger.getRecentLogs();
    logger.exportLogsAsJson();
    logger.clearLogs();
  });
});
