/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryLogger, scrubSensitiveData } from '../src/telemetry/logger.ts';

test('TelemetryLogger writes to the console only and never calls fetch', () => {
  const fetchCalls: unknown[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (...args: unknown[]) => { fetchCalls.push(args); return new Response(); }) as typeof fetch;
  const consoleLog = mock.method(console, 'log', () => {});
  const consoleError = mock.method(console, 'error', () => {});
  try {
    const logger = new TelemetryLogger({ appName: 'boutique-test' });
    const entry = logger.info('Product order initiated', { productId: 'prod-456', ip: '203.0.113.7' });
    logger.crash('Checkout crash');
    assert.equal(entry?.level, 'INFO');
    assert.equal(entry?.appName, 'boutique-test');
    assert.equal(consoleLog.mock.callCount(), 1);
    assert.equal(consoleError.mock.callCount(), 1);
    assert.equal(fetchCalls.length, 0);
  } finally {
    mock.restoreAll();
    globalThis.fetch = originalFetch;
  }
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

test('TelemetryLogger handles multi-level logging', () => {
  const logger = new TelemetryLogger({ appName: 'boutique-multi-test' });

  const secLog = logger.security('Admin auth attempt', { ip: '127.0.0.1' });
  assert.equal(secLog?.level, 'SECURITY');

  const teleLog = logger.telemetry('variant_selected', { size: '38', color: 'Krem' });
  assert.equal(teleLog?.level, 'TELEMETRY');

  const visLog = logger.visitor('shop_page', { referrer: 'instagram' });
  assert.equal(visLog?.level, 'VISITOR');

  const perfLog = logger.performance('image_preload_latency', 22);
  assert.equal(perfLog?.level, 'PERF');

  assert.equal(logger.inMemoryBuffer.length, 4);
});
