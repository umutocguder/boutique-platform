/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";
import type { CustomerUser, CustomerAddress } from "../types/index.ts";

export interface CustomerAccount {
  id: string;
  fullName: string;
  phone: string; // Clean normalized digits
  email: string; // Lowercase
  passwordHash: string;
  passwordSalt: string;
  savedAddresses: CustomerAddress[];
  createdAt: string;
  updatedAt: string;
  failedLoginAttempts: number;
  lockedUntil: number | null; // epoch ms
  lastLoginAt?: string | null;
}

export interface CustomerSessionPayload {
  customerId: string;
  phone: string;
  email: string;
  fullName: string;
  issuedAt: number;
  expiresAt: number;
}

/**
 * Customer session signing key. In production it MUST come from the environment (fail closed).
 * Evaluated lazily so a missing secret fails the request rather than the build.
 */
function getCustomerSessionSecret(): string {
  const value = process.env.CUSTOMER_SESSION_SECRET;
  if (value && value.trim().length > 0) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Missing required environment variable: CUSTOMER_SESSION_SECRET");
  }
  return "dev-only-customer-session-secret-not-for-production";
}

export const CUSTOMER_LOCKOUT_CONFIG = {
  maxFailedAttempts: 5,
  lockoutDurationMs: 15 * 60 * 1000, // 15 minutes lockout
};

// Storage paths
const DATA_DIR = path.join(process.cwd(), ".data");
const CUSTOMERS_FILE = path.join(DATA_DIR, "customers.json");
const TMP_CUSTOMERS_FILE = path.join(os.tmpdir(), "misbetyy_customers.json");
const TMP_LOCKOUT_FILE = path.join(os.tmpdir(), "misbetyy_account_lockout.json");

// In-memory fallback
let MEMORY_CUSTOMERS: CustomerAccount[] = [];

/**
 * Normalizes phone number into clean 10 or 11 digits format.
 */
export function normalizePhone(rawPhone: string): string {
  if (!rawPhone) return "";
  let digits = rawPhone.replace(/\D/g, "");
  // If starts with 90 and 12 digits, strip country code
  if (digits.startsWith("90") && digits.length === 12) {
    digits = digits.slice(2);
  }
  // Ensure leading 0 for Turkish standard (05XX)
  if (digits.length === 10 && digits.startsWith("5")) {
    digits = "0" + digits;
  }
  return digits;
}

/**
 * Normalizes email to lowercase trimmed string.
 */
export function normalizeEmail(rawEmail?: string): string {
  if (!rawEmail) return "";
  return rawEmail.trim().toLowerCase();
}

/**
 * Reads all customer records from persistent storage.
 */
export function readCustomerAccounts(): CustomerAccount[] {
  for (const filePath of [CUSTOMERS_FILE, TMP_CUSTOMERS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          MEMORY_CUSTOMERS = parsed;
          return parsed;
        }
      }
    } catch {}
  }
  return MEMORY_CUSTOMERS;
}

/**
 * Persists all customer records to file and tmpdir.
 */
export function writeCustomerAccounts(accounts: CustomerAccount[]): void {
  MEMORY_CUSTOMERS = accounts;
  const payload = JSON.stringify(accounts, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CUSTOMERS_FILE, payload, "utf-8");
  } catch {}

  try {
    fs.writeFileSync(TMP_CUSTOMERS_FILE, payload, "utf-8");
  } catch {}
}

/**
 * Reads lockout records across serverless lambdas.
 */
interface LockoutEntry {
  failedAttempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

function readLockoutCache(): Record<string, LockoutEntry> {
  try {
    if (fs.existsSync(TMP_LOCKOUT_FILE)) {
      const data = JSON.parse(fs.readFileSync(TMP_LOCKOUT_FILE, "utf-8"));
      if (data && typeof data === "object") return data;
    }
  } catch {}
  return {};
}

function writeLockoutCache(cache: Record<string, LockoutEntry>): void {
  try {
    fs.writeFileSync(TMP_LOCKOUT_FILE, JSON.stringify(cache), "utf-8");
  } catch {}
}

/**
 * Validates password strength:
 * - Minimum 8 characters
 * - Must contain at least one letter and at least one number
 */
export function validatePasswordStrength(password: string): { valid: boolean; error?: string } {
  if (!password || typeof password !== "string") {
    return { valid: false, error: "Şifre alanı boş bırakılamaz." };
  }
  if (password.length < 8) {
    return { valid: false, error: "Şifreniz en az 8 karakter uzunluğunda olmalıdır." };
  }
  if (!/[a-zA-ZğüşıöçĞÜŞİÖÇ]/.test(password)) {
    return { valid: false, error: "Şifreniz en az bir harf içermelidir." };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: "Şifreniz en az bir rakam içermelidir." };
  }
  return { valid: true };
}

/**
 * Generates cryptographic salt and hash using PBKDF2 SHA-512 (100,000 iterations).
 */
export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(32).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
  return { salt, hash };
}

/**
 * Verifies a password against the stored salt and hash in constant time.
 */
export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
    const bufA = Buffer.from(computedHash, "hex");
    const bufB = Buffer.from(expectedHash, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

/**
 * Constant-time dummy hash calculation to prevent user enumeration via timing attacks.
 */
const DUMMY_SALT = "0".repeat(64);
const DUMMY_HASH = "0".repeat(128);
export function performDummyHashVerification(password: string): void {
  try {
    crypto.pbkdf2Sync(password, DUMMY_SALT, 100000, 64, "sha512");
  } catch {}
}

/**
 * Finds customer by phone or email.
 */
export function findCustomerByIdentifier(rawIdentifier: string): CustomerAccount | null {
  const accounts = readCustomerAccounts();
  const cleanPhone = normalizePhone(rawIdentifier);
  const cleanEmail = normalizeEmail(rawIdentifier);

  for (const acc of accounts) {
    if (cleanPhone && acc.phone === cleanPhone) return acc;
    if (cleanEmail && acc.email === cleanEmail) return acc;
  }
  return null;
}

/**
 * Finds customer by unique customer ID.
 */
export function findCustomerById(id: string): CustomerAccount | null {
  const accounts = readCustomerAccounts();
  return accounts.find((acc) => acc.id === id) || null;
}

/**
 * Checks if an account or IP is currently locked out.
 */
export function checkAccountLockout(
  identifier: string,
  ip: string
): { isLocked: boolean; remainingSeconds: number; remainingMinutes: number } {
  const now = Date.now();
  const cache = readLockoutCache();

  const keys = [`id:${identifier.toLowerCase()}`, `ip:${ip}`];

  for (const key of keys) {
    const record = cache[key];
    if (record && record.lockedUntil && record.lockedUntil > now) {
      const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
      const remainingMinutes = Math.ceil(remainingSeconds / 60);
      return { isLocked: true, remainingSeconds, remainingMinutes };
    }
  }

  // Also check database account lockedUntil
  const customer = findCustomerByIdentifier(identifier);
  if (customer && customer.lockedUntil && customer.lockedUntil > now) {
    const remainingSeconds = Math.ceil((customer.lockedUntil - now) / 1000);
    const remainingMinutes = Math.ceil(remainingSeconds / 60);
    return { isLocked: true, remainingSeconds, remainingMinutes };
  }

  return { isLocked: false, remainingSeconds: 0, remainingMinutes: 0 };
}

/**
 * Records a failed login attempt for an identifier and IP.
 * Locks the account for 15 minutes when 5 consecutive failures occur.
 */
export function recordFailedLogin(
  identifier: string,
  ip: string
): {
  isLocked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  remainingSeconds: number;
} {
  const now = Date.now();
  const cache = readLockoutCache();
  const idKey = `id:${identifier.toLowerCase()}`;
  const ipKey = `ip:${ip}`;

  const entry = cache[idKey] || { failedAttempts: 0, lockedUntil: null, lastAttemptAt: now };
  entry.failedAttempts += 1;
  entry.lastAttemptAt = now;

  let isLocked = false;
  let remainingSeconds = 0;

  if (entry.failedAttempts >= CUSTOMER_LOCKOUT_CONFIG.maxFailedAttempts) {
    entry.lockedUntil = now + CUSTOMER_LOCKOUT_CONFIG.lockoutDurationMs;
    isLocked = true;
    remainingSeconds = Math.ceil(CUSTOMER_LOCKOUT_CONFIG.lockoutDurationMs / 1000);
  }

  cache[idKey] = entry;

  // Also update IP entry
  const ipEntry = cache[ipKey] || { failedAttempts: 0, lockedUntil: null, lastAttemptAt: now };
  ipEntry.failedAttempts += 1;
  ipEntry.lastAttemptAt = now;
  if (ipEntry.failedAttempts >= CUSTOMER_LOCKOUT_CONFIG.maxFailedAttempts * 2) {
    ipEntry.lockedUntil = now + CUSTOMER_LOCKOUT_CONFIG.lockoutDurationMs;
  }
  cache[ipKey] = ipEntry;

  writeLockoutCache(cache);

  // Sync with persistent account object if exists
  const accounts = readCustomerAccounts();
  const cleanPhone = normalizePhone(identifier);
  const cleanEmail = normalizeEmail(identifier);
  const foundIndex = accounts.findIndex(
    (a) => (cleanPhone && a.phone === cleanPhone) || (cleanEmail && a.email === cleanEmail)
  );

  if (foundIndex !== -1) {
    accounts[foundIndex].failedLoginAttempts = entry.failedAttempts;
    accounts[foundIndex].lockedUntil = entry.lockedUntil;
    accounts[foundIndex].updatedAt = new Date().toISOString();
    writeCustomerAccounts(accounts);
  }

  const remainingAttempts = Math.max(0, CUSTOMER_LOCKOUT_CONFIG.maxFailedAttempts - entry.failedAttempts);

  return {
    isLocked,
    failedAttempts: entry.failedAttempts,
    remainingAttempts,
    remainingSeconds,
  };
}

/**
 * Resets failed login attempts for an identifier upon successful authentication.
 */
export function resetFailedLogin(identifier: string, ip: string): void {
  const cache = readLockoutCache();
  delete cache[`id:${identifier.toLowerCase()}`];
  writeLockoutCache(cache);

  const accounts = readCustomerAccounts();
  const cleanPhone = normalizePhone(identifier);
  const cleanEmail = normalizeEmail(identifier);
  const foundIndex = accounts.findIndex(
    (a) => (cleanPhone && a.phone === cleanPhone) || (cleanEmail && a.email === cleanEmail)
  );

  if (foundIndex !== -1) {
    accounts[foundIndex].failedLoginAttempts = 0;
    accounts[foundIndex].lockedUntil = null;
    accounts[foundIndex].lastLoginAt = new Date().toISOString();
    accounts[foundIndex].updatedAt = new Date().toISOString();
    writeCustomerAccounts(accounts);
  }
}

/**
 * Creates a new customer account.
 */
export function createCustomerAccount(params: {
  fullName: string;
  phone: string;
  email?: string;
  password: string;
}): CustomerAccount {
  const accounts = readCustomerAccounts();
  const cleanPhone = normalizePhone(params.phone);
  const cleanEmail = normalizeEmail(params.email);

  const { salt, hash } = hashPassword(params.password);

  const newAccount: CustomerAccount = {
    id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    fullName: params.fullName.trim(),
    phone: cleanPhone,
    email: cleanEmail,
    passwordHash: hash,
    passwordSalt: salt,
    savedAddresses: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: new Date().toISOString(),
  };

  accounts.push(newAccount);
  writeCustomerAccounts(accounts);
  return newAccount;
}

/**
 * Resets a customer's password and clears lockouts.
 */
export function resetCustomerPassword(identifier: string, newPassword: string): boolean {
  const accounts = readCustomerAccounts();
  const cleanPhone = normalizePhone(identifier);
  const cleanEmail = normalizeEmail(identifier);

  const foundIndex = accounts.findIndex(
    (a) => (cleanPhone && a.phone === cleanPhone) || (cleanEmail && a.email === cleanEmail)
  );

  if (foundIndex === -1) return false;

  const { salt, hash } = hashPassword(newPassword);
  accounts[foundIndex].passwordSalt = salt;
  accounts[foundIndex].passwordHash = hash;
  accounts[foundIndex].failedLoginAttempts = 0;
  accounts[foundIndex].lockedUntil = null;
  accounts[foundIndex].updatedAt = new Date().toISOString();

  writeCustomerAccounts(accounts);

  // Clear cache lockout
  const cache = readLockoutCache();
  delete cache[`id:${identifier.toLowerCase()}`];
  if (cleanPhone) delete cache[`id:${cleanPhone}`];
  if (cleanEmail) delete cache[`id:${cleanEmail}`];
  writeLockoutCache(cache);

  return true;
}

/**
 * Updates customer saved addresses.
 */
export function updateCustomerSavedAddress(customerId: string, address: CustomerAddress): CustomerAccount | null {
  const accounts = readCustomerAccounts();
  const index = accounts.findIndex((a) => a.id === customerId);
  if (index === -1) return null;

  const current = accounts[index].savedAddresses || [];
  accounts[index].savedAddresses = [address, ...current.slice(0, 4)];
  accounts[index].updatedAt = new Date().toISOString();

  writeCustomerAccounts(accounts);
  return accounts[index];
}

/**
 * Converts internal CustomerAccount into safe public CustomerUser (stripping password hash & salt).
 */
export function toSafeCustomerUser(account: CustomerAccount): CustomerUser {
  return {
    id: account.id,
    fullName: account.fullName,
    phone: account.phone,
    email: account.email,
    savedAddresses: account.savedAddresses,
    createdAt: account.createdAt,
  };
}

/**
 * Generates an HMAC-SHA256 signed session token for a customer.
 */
export function createCustomerSessionToken(account: CustomerAccount): string {
  const payload: CustomerSessionPayload = {
    customerId: account.id,
    phone: account.phone,
    email: account.email,
    fullName: account.fullName,
    issuedAt: Date.now(),
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
  };

  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getCustomerSessionSecret())
    .update(payloadBase64)
    .digest("base64url");

  return `${payloadBase64}.${signature}`;
}

/**
 * Verifies and parses an HMAC-SHA256 signed session token.
 */
export function verifyCustomerSessionToken(token: string): CustomerSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadBase64, providedSig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getCustomerSessionSecret())
    .update(payloadBase64)
    .digest("base64url");

  // Constant time comparison
  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const payload: CustomerSessionPayload = JSON.parse(Buffer.from(payloadBase64, "base64url").toString("utf-8"));
    if (Date.now() > payload.expiresAt) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
