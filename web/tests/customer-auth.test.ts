/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  recordFailedLogin,
  resetFailedLogin,
  checkAccountLockout,
  normalizePhone,
  normalizeEmail,
  createCustomerSessionToken,
  verifyCustomerSessionToken,
  createCustomerAccount,
  findCustomerByIdentifier,
  resetCustomerPassword,
  toSafeCustomerUser,
} from '../src/lib/customer-service.ts';

test('Customer Auth: validatePasswordStrength checks minimum length, letters, and numbers', () => {
  // Invalid passwords
  assert.strictEqual(validatePasswordStrength('').valid, false);
  assert.strictEqual(validatePasswordStrength('short').valid, false);
  assert.strictEqual(validatePasswordStrength('onlyletters').valid, false);
  assert.strictEqual(validatePasswordStrength('12345678').valid, false);

  // Valid passwords
  assert.strictEqual(validatePasswordStrength('MissBetyy2026').valid, true);
  assert.strictEqual(validatePasswordStrength('GucluSifre42!').valid, true);
  assert.strictEqual(validatePasswordStrength('konya42020').valid, true);
});

test('Customer Auth: PBKDF2 salt and hash generation & timing-safe verification', () => {
  const password = 'BoutiquePassword2026!';
  const { salt, hash } = hashPassword(password);

  assert.ok(salt.length >= 32);
  assert.ok(hash.length >= 64);

  // Correct password verification
  const isValid = verifyPassword(password, salt, hash);
  assert.strictEqual(isValid, true);

  // Wrong password verification
  const isInvalid = verifyPassword('WrongPassword123!', salt, hash);
  assert.strictEqual(isInvalid, false);
});

test('Customer Auth: Brute-force protection & account lockout after 5 failed attempts', () => {
  const testId = `test_user_${Date.now()}`;
  // Unique IP per run: IP lockouts persist in a temp file, so a fixed IP would accumulate across runs.
  const testIp = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(1 + Math.random() * 250)}`;

  // Initially not locked
  const initialCheck = checkAccountLockout(testId, testIp);
  assert.strictEqual(initialCheck.isLocked, false);

  // Attempts 1 to 4 should record failure without locking
  for (let i = 1; i <= 4; i++) {
    const attempt = recordFailedLogin(testId, testIp);
    assert.strictEqual(attempt.isLocked, false);
    assert.strictEqual(attempt.remainingAttempts, 5 - i);
  }

  // 5th attempt must lock the account for 15 minutes
  const finalAttempt = recordFailedLogin(testId, testIp);
  assert.strictEqual(finalAttempt.isLocked, true);
  assert.strictEqual(finalAttempt.remainingAttempts, 0);
  assert.ok(finalAttempt.remainingSeconds > 0);

  // Subsequent check must report locked
  const lockedCheck = checkAccountLockout(testId, testIp);
  assert.strictEqual(lockedCheck.isLocked, true);
  assert.ok(lockedCheck.remainingMinutes > 0);

  // Resetting failed login upon successful authentication or password reset
  resetFailedLogin(testId, testIp);
  const resetCheck = checkAccountLockout(testId, testIp);
  assert.strictEqual(resetCheck.isLocked, false);
});

test('Customer Auth: Phone and Email normalization', () => {
  assert.strictEqual(normalizePhone('0 532 123 45 67'), '05321234567');
  assert.strictEqual(normalizePhone('+90 532 123 45 67'), '05321234567');
  assert.strictEqual(normalizePhone('5321234567'), '05321234567');
  assert.strictEqual(normalizeEmail('  Ornek.Musteri@Gmail.com  '), 'ornek.musteri@gmail.com');
});

test('Customer Auth: HMAC-SHA256 session token generation and verification', () => {
  const dummyAccount = {
    id: 'usr_mock_123',
    fullName: 'Betül Özkulu',
    phone: '05320532085',
    email: 'betul@misbetyy.com',
    passwordHash: 'dummy',
    passwordSalt: 'dummy',
    savedAddresses: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    failedLoginAttempts: 0,
    lockedUntil: null,
  };

  const token = createCustomerSessionToken(dummyAccount);
  assert.ok(token.includes('.'));

  // Valid token verification
  const payload = verifyCustomerSessionToken(token);
  assert.ok(payload);
  assert.strictEqual(payload?.customerId, 'usr_mock_123');
  assert.strictEqual(payload?.fullName, 'Betül Özkulu');

  // Tampered token rejection
  const tamperedToken = token.slice(0, -5) + 'xxxxx';
  const invalidPayload = verifyCustomerSessionToken(tamperedToken);
  assert.strictEqual(invalidPayload, null);
});

test('Customer Auth: Account creation, safe user projection and password reset', () => {
  const phone = `0532${Math.floor(1000000 + Math.random() * 9000000)}`;
  const account = createCustomerAccount({
    fullName: 'Test Müşteri',
    phone,
    email: 'test@misbetyy.com',
    password: 'InitialPassword123!',
  });

  assert.ok(account.id.startsWith('usr_'));
  assert.strictEqual(account.fullName, 'Test Müşteri');
  assert.strictEqual(account.phone, phone);

  // Safe user projection must not leak passwordHash or passwordSalt
  const safeUser = toSafeCustomerUser(account);
  assert.strictEqual((safeUser as any).passwordHash, undefined);
  assert.strictEqual((safeUser as any).passwordSalt, undefined);

  // Lookup
  const found = findCustomerByIdentifier(phone);
  assert.ok(found);
  assert.strictEqual(found?.fullName, 'Test Müşteri');

  // Verify initial password
  assert.strictEqual(verifyPassword('InitialPassword123!', found!.passwordSalt, found!.passwordHash), true);

  // Reset password
  const resetSuccess = resetCustomerPassword(phone, 'NewUpdatedPassword2026!');
  assert.strictEqual(resetSuccess, true);

  const updated = findCustomerByIdentifier(phone);
  assert.ok(updated);
  assert.strictEqual(verifyPassword('InitialPassword123!', updated!.passwordSalt, updated!.passwordHash), false);
  assert.strictEqual(verifyPassword('NewUpdatedPassword2026!', updated!.passwordSalt, updated!.passwordHash), true);
});
