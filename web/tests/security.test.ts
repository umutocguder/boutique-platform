/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { sanitizeInput, isSafeExternalUrl, isValidShopierUrl, verifyAdminPinWithLockout } from '../src/lib/security.ts';
import type { PinLockoutState } from '../src/lib/security.ts';

test('Security: sanitizeInput strips script tags and malicious HTML', () => {
  const dirty = '<script>alert("hacked")</script><b>Miss Betyy Butik</b>';
  const clean = sanitizeInput(dirty);
  assert.strictEqual(clean, 'Miss Betyy Butik');

  const nested = '<div><script src="evil.js"></script>Özel Tasarım Elbise</div>';
  assert.strictEqual(sanitizeInput(nested), 'Özel Tasarım Elbise');

  assert.strictEqual(sanitizeInput(''), '');
});

test('Security: URL validation blocks malicious protocols and verifies legitimate Shopier URLs', () => {
  // Safe Shopier URLs
  assert.strictEqual(isValidShopierUrl('https://www.shopier.com/misbetyy/49577981'), true);
  assert.strictEqual(isValidShopierUrl('https://shopier.com/misbetyy'), true);

  // Malicious protocols
  assert.strictEqual(isValidShopierUrl('javascript:alert(1)'), false);
  assert.strictEqual(isValidShopierUrl('data:text/html,<script>evil</script>'), false);
  assert.strictEqual(isValidShopierUrl('vbscript:msgbox(1)'), false);

  // Phishing / Foreign domains
  assert.strictEqual(isValidShopierUrl('https://fake-shopier.phishing.com/pay'), false);
  assert.strictEqual(isValidShopierUrl('https://malicious-site.com/steal'), false);

  // Allowed domain checks
  assert.strictEqual(isSafeExternalUrl('https://instagram.com/misbetyy', ['instagram.com']), true);
  assert.strictEqual(isSafeExternalUrl('https://evil-site.com', ['instagram.com']), false);

  // Open-redirect shapes: protocol-relative and backslash variants must never count as same-site paths
  for (const bad of ['//evil.com', '/\\evil.com', '\\\\evil.com', '\\/evil.com', '/\t/evil.com', '/\n/evil.com']) {
    assert.strictEqual(isSafeExternalUrl(bad), false, `expected reject: ${JSON.stringify(bad)}`);
  }
  assert.strictEqual(isSafeExternalUrl('/urunler?sort=yeni'), true);
});

test('Security: Admin PIN verification and brute-force lockout logic', () => {
  const CORRECT_PIN = '2026';
  let state: PinLockoutState = { failedAttempts: 0, lockedUntil: null };

  // 1. Successful verification
  const successResult = verifyAdminPinWithLockout('2026', CORRECT_PIN, state);
  assert.strictEqual(successResult.success, true);
  assert.strictEqual(successResult.state.failedAttempts, 0);

  // 2. Failed attempt 1 to 4
  for (let i = 1; i <= 4; i++) {
    const failRes = verifyAdminPinWithLockout('9999', CORRECT_PIN, state);
    assert.strictEqual(failRes.success, false);
    assert.strictEqual(failRes.state.failedAttempts, i);
    assert.strictEqual(failRes.state.lockedUntil, null);
    state = failRes.state;
  }

  // 3. 5th Failed attempt triggers lockout
  const lockRes = verifyAdminPinWithLockout('0000', CORRECT_PIN, state);
  assert.strictEqual(lockRes.success, false);
  assert.strictEqual(lockRes.state.failedAttempts, 5);
  assert.notStrictEqual(lockRes.state.lockedUntil, null);
  assert.ok(lockRes.state.lockedUntil! > Date.now());
  assert.ok(lockRes.message?.includes('kilitlendi'));

  // 4. While locked out, even the correct PIN is rejected
  const attemptDuringLock = verifyAdminPinWithLockout('2026', CORRECT_PIN, lockRes.state);
  assert.strictEqual(attemptDuringLock.success, false);
  assert.ok(attemptDuringLock.message?.includes('bekleyiniz'));
});

import { 
  timingSafeEqualString, 
  createSignedSessionToken, 
  verifySignedSessionToken, 
  DEFAULT_SESSION_DURATION_MS 
} from '../src/lib/crypto-auth.ts';
import { createTestD1Database } from '../src/lib/d1/sqlite-adapter.ts';
import { setTestD1Database } from '../src/lib/runtime-env.ts';
import { isCheckoutRequestThrottled } from '../src/lib/checkout-request.ts';

test('Security: timingSafeEqualString compares strings in constant time', () => {
  assert.strictEqual(timingSafeEqualString('2026', '2026'), true);
  assert.strictEqual(timingSafeEqualString('secret-password', 'secret-password'), true);
  assert.strictEqual(timingSafeEqualString('2026', '2027'), false);
  assert.strictEqual(timingSafeEqualString('2026', '202'), false);
  assert.strictEqual(timingSafeEqualString('2026', '20260'), false);
  assert.strictEqual(timingSafeEqualString('', ''), true);
  assert.strictEqual(timingSafeEqualString('', 'a'), false);
});

test('Security: HMAC session token creation, verification and anti-tampering', async () => {
  const secretKey = 'test_secret_salt_for_unit_tests_12345';
  const now = Date.now();
  const payload = {
    role: 'admin' as const,
    issuedAt: now,
    expiresAt: now + DEFAULT_SESSION_DURATION_MS,
    boutiqueId: 'b_misbetyy'
  };

  // 1. Generate token
  const token = await createSignedSessionToken(payload, secretKey);
  assert.ok(token);
  assert.strictEqual(token.split('.').length, 3, 'Token must follow header.payload.signature format');

  // 2. Verify valid token
  const verifyResult = await verifySignedSessionToken(token, secretKey);
  assert.strictEqual(verifyResult.valid, true);
  assert.strictEqual(verifyResult.payload?.role, 'admin');
  assert.strictEqual(verifyResult.payload?.boutiqueId, 'b_misbetyy');

  // 3. Reject tampered signature
  const tamperedToken = token.slice(0, -5) + 'xxxxx';
  const tamperedResult = await verifySignedSessionToken(tamperedToken, secretKey);
  assert.strictEqual(tamperedResult.valid, false);
  assert.ok(tamperedResult.error?.includes('İmza'));

  // 4. Reject token verified with wrong secret
  const wrongSecretResult = await verifySignedSessionToken(token, 'different_wrong_secret_key');
  assert.strictEqual(wrongSecretResult.valid, false);

  // 5. Reject expired token
  const expiredPayload = {
    role: 'admin' as const,
    issuedAt: now - 100000,
    expiresAt: now - 5000, // Expired 5 seconds ago
    boutiqueId: 'b_misbetyy'
  };
  const expiredToken = await createSignedSessionToken(expiredPayload, secretKey);
  const expiredResult = await verifySignedSessionToken(expiredToken, secretKey);
  assert.strictEqual(expiredResult.valid, false);
  assert.ok(expiredResult.error?.includes('doldu'));

  // 6. Reject malformed tokens
  assert.strictEqual((await verifySignedSessionToken('', secretKey)).valid, false);
  assert.strictEqual((await verifySignedSessionToken('random.string', secretKey)).valid, false);
});

test('Security: per-IP checkout throttle locks after the limit within the window (D1-backed)', async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const ip = `203.0.113.${Math.floor(Math.random() * 250) + 1}`;
    assert.strictEqual(await isCheckoutRequestThrottled('unit', ip, 3, 300), false);
    assert.strictEqual(await isCheckoutRequestThrottled('unit', ip, 3, 300), false);
    assert.strictEqual(await isCheckoutRequestThrottled('unit', ip, 3, 300), true);
    // A different IP, or a different endpoint scope, has its own counter.
    assert.strictEqual(await isCheckoutRequestThrottled('unit', '203.0.113.251', 3, 300), false);
    assert.strictEqual(await isCheckoutRequestThrottled('other', ip, 3, 300), false);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

