/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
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
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from '../src/lib/server-rate-limit.ts';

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

test('Security: Server-side IP rate limiting and brute-force lockout', () => {
  const testIp = `192.168.1.${Math.floor(Math.random() * 250) + 1}`;

  // 1. Initially allowed
  const initialCheck = checkRateLimit(testIp);
  assert.strictEqual(initialCheck.allowed, true);
  assert.strictEqual(initialCheck.remainingAttempts, 5);

  // 2. First 4 failed attempts
  for (let i = 1; i <= 4; i++) {
    const record = recordFailedAttempt(testIp);
    assert.strictEqual(record.isLocked, false);
    assert.strictEqual(record.remainingAttempts, 5 - i);
  }

  // Check state before 5th attempt
  const preFifthCheck = checkRateLimit(testIp);
  assert.strictEqual(preFifthCheck.allowed, true);
  assert.strictEqual(preFifthCheck.remainingAttempts, 1);

  // 3. 5th failed attempt locks out the IP
  const fifthRecord = recordFailedAttempt(testIp);
  assert.strictEqual(fifthRecord.isLocked, true);
  assert.strictEqual(fifthRecord.remainingAttempts, 0);
  assert.ok(fifthRecord.retryAfterSeconds! > 0);

  // 4. Check immediately after lock
  const lockedCheck = checkRateLimit(testIp);
  assert.strictEqual(lockedCheck.allowed, false);
  assert.strictEqual(lockedCheck.remainingAttempts, 0);
  assert.ok(lockedCheck.retryAfterSeconds! > 0);

  // 5. Reset unlocks the IP
  resetRateLimit(testIp);
  const postResetCheck = checkRateLimit(testIp);
  assert.strictEqual(postResetCheck.allowed, true);
  assert.strictEqual(postResetCheck.remainingAttempts, 5);
});

