/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import {
  generateIyzicoAuthHeader,
  normalizeGsmNumber,
  normalizeIdentityNumber,
  isIyzicoConfigured,
  getIyzicoBaseUrl,
} from '../src/lib/iyzico-service.ts';

test('iyzico Security: generateIyzicoAuthHeader produces valid IYZWSv2 HMAC-SHA256 Base64 header', () => {
  const apiKey = 'test_api_key_123';
  const secretKey = 'test_secret_key_456';
  const uriPath = '/payment/iyzipay/checkoutform/initialize/auth/ecom';
  const requestBody = {
    locale: 'tr',
    price: '100.00',
    paidPrice: '100.00',
    currency: 'TRY',
  };

  const header = generateIyzicoAuthHeader(apiKey, secretKey, uriPath, requestBody);
  assert.ok(header.startsWith('IYZWSv2 '));

  const base64Part = header.slice(8);
  const decoded = Buffer.from(base64Part, 'base64').toString('utf8');

  assert.ok(decoded.includes('apiKey:test_api_key_123'));
  assert.ok(decoded.includes('&randomKey:'));
  assert.ok(decoded.includes('&signature:'));
});

test('iyzico Validation: normalizeGsmNumber formats to international Turkish GSM +905xxxxxxxxx', () => {
  assert.strictEqual(normalizeGsmNumber('0532 053 20 85'), '+905320532085');
  assert.strictEqual(normalizeGsmNumber('5320532085'), '+905320532085');
  assert.strictEqual(normalizeGsmNumber('+90 532 053 20 85'), '+905320532085');
  assert.strictEqual(normalizeGsmNumber('905320532085'), '+905320532085');
});

test('iyzico Validation: normalizeIdentityNumber validates 11-digit TCKN or returns compliant placeholder', () => {
  assert.strictEqual(normalizeIdentityNumber('12345678901'), '12345678901');
  assert.strictEqual(normalizeIdentityNumber(''), '11111111111');
  assert.strictEqual(normalizeIdentityNumber(undefined), '11111111111');
  assert.strictEqual(normalizeIdentityNumber('123'), '11111111111');
});

test('iyzico Configuration: isIyzicoConfigured returns true only when both keys exist', () => {
  const oldApi = process.env.IYZICO_API_KEY;
  const oldSec = process.env.IYZICO_SECRET_KEY;

  delete process.env.IYZICO_API_KEY;
  delete process.env.IYZICO_SECRET_KEY;
  assert.strictEqual(isIyzicoConfigured(), false);

  process.env.IYZICO_API_KEY = 'test_key';
  assert.strictEqual(isIyzicoConfigured(), false);

  process.env.IYZICO_SECRET_KEY = 'test_secret';
  assert.strictEqual(isIyzicoConfigured(), true);

  // Restore
  if (oldApi) process.env.IYZICO_API_KEY = oldApi;
  else delete process.env.IYZICO_API_KEY;
  if (oldSec) process.env.IYZICO_SECRET_KEY = oldSec;
  else delete process.env.IYZICO_SECRET_KEY;
});

test('iyzico Environment: getIyzicoBaseUrl resolves live or sandbox endpoint correctly', () => {
  const oldBase = process.env.IYZICO_BASE_URL;
  delete process.env.IYZICO_BASE_URL;

  const url = getIyzicoBaseUrl();
  assert.ok(url.includes('iyzipay.com'));

  process.env.IYZICO_BASE_URL = 'https://custom.api.iyzipay.com/';
  assert.strictEqual(getIyzicoBaseUrl(), 'https://custom.api.iyzipay.com');

  if (oldBase) process.env.IYZICO_BASE_URL = oldBase;
  else delete process.env.IYZICO_BASE_URL;
});
