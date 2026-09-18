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
