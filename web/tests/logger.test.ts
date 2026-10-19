/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryLogger, scrubSensitiveData, toFirestoreFields } from '../src/telemetry/logger.ts';
import { FIREBASE_ECOSYSTEM_CONFIG } from '../src/telemetry/firebaseConfig.ts';

test('FIREBASE_ECOSYSTEM_CONFIG targets umutocgdr@gmail.com and hopem-software-cloud', () => {
  assert.equal(FIREBASE_ECOSYSTEM_CONFIG.account, 'umutocgdr@gmail.com');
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

test('scrubSensitiveData redacts sensitive keys, TCKN and credit card numbers', () => {
  const sensitivePayload = {
    username: 'boutiqueuser',
    password: 'supersecretpassword123',
    token: 'jwt-token-xyz',
    userTckn: '12345678901',
    payment: {
      creditCard: '4543 1234 5678 9012',
      cvv: '123',
      description: 'Order for customer with TCKN 23456789012'
    }
  };

  const scrubbed = scrubSensitiveData(sensitivePayload) as any;
  assert.equal(scrubbed.username, 'boutiqueuser');
  assert.equal(scrubbed.password, '***REDACTED***');
  assert.equal(scrubbed.token, '***REDACTED***');
  assert.equal(scrubbed.payment.cvv, '***REDACTED***');
  assert.equal(scrubbed.payment.creditCard, '***REDACTED***');
  assert.equal(scrubbed.payment.description.includes('***TCKN_REDACTED***'), true);
});

test('toFirestoreFields correctly maps JavaScript types to Firestore REST types', () => {
  const sample = {
    title: 'Product Viewed',
    stock: 12,
    price: 899.99,
    inStock: true,
    deletedAt: null,
    meta: { color: 'Bordo' }
  };

  const fields = toFirestoreFields(sample) as any;
  assert.equal(fields.title.stringValue, 'Product Viewed');
  assert.equal(fields.stock.integerValue, '12');
  assert.equal(fields.price.doubleValue, 899.99);
  assert.equal(fields.inStock.booleanValue, true);
  assert.equal(fields.deletedAt.nullValue, null);
  assert.ok(fields.meta.stringValue.includes('Bordo'));
});

test('TelemetryLogger handles multi-level logging and collection routing', () => {
  const logger = new TelemetryLogger({ appName: 'boutique-multi-test' });

  const secLog = logger.security('Admin auth attempt', { ip: '127.0.0.1' });
  assert.equal(secLog?.level, 'SECURITY');
  assert.equal(secLog?.targetCollection, 'security_audit_logs');

  const teleLog = logger.telemetry('variant_selected', { size: '38', color: 'Krem' });
  assert.equal(teleLog?.level, 'TELEMETRY');
  assert.equal(teleLog?.targetCollection, 'telemetry_logs');

  const visLog = logger.visitor('shop_page', { referrer: 'instagram' });
  assert.equal(visLog?.level, 'VISITOR');
  assert.equal(visLog?.targetCollection, 'visitor_logs');

  const perfLog = logger.performance('image_preload_latency', 22);
  assert.equal(perfLog?.level, 'PERF');

  assert.equal(logger.inMemoryBuffer.length, 4);
});
