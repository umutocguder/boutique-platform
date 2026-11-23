/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { promisify } from "node:util";

const pbkdf2 = promisify(crypto.pbkdf2);

// New hashes carry their cost in the stored string. Cloudflare Workers reject PBKDF2 above 100000 iterations
// ("iteration counts above 100000 are not supported"), so this is the highest cost the production runtime can run.
const PBKDF2_ITERATIONS = 100000;
// Hashes stored without a cost tag were written with one of these two counts; verify both, then rehash on login.
const UNTAGGED_PBKDF2_ITERATIONS = [100000, 210000];
const PBKDF2_HASH_TAG = "pbkdf2-sha512";
const PBKDF2_HASH_PATTERN = /^pbkdf2-sha512\$(\d+)\$([0-9a-f]+)$/;
const PBKDF2_KEY_LENGTH = 64;
const PBKDF2_DIGEST = "sha512";

export type KeyPurpose = "session" | "otp" | "captcha" | "pii";

export function deriveKey(masterSecret: string, purpose: KeyPurpose): string {
  return crypto.createHmac("sha256", masterSecret).update(`mb-auth:${purpose}`).digest("hex");
}

function piiCipherKey(masterSecret: string): Buffer {
  return crypto.createHmac("sha256", masterSecret).update("mb-auth:pii:aes256gcm").digest();
}

export function encryptSensitiveField(plaintext: string, masterSecret: string): string {
  const clean = String(plaintext || "").trim();
  if (!clean) return "";
  if (clean.startsWith("enc:v1:")) return clean;
  const key = piiCipherKey(masterSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

// legacySecret lets values written under an older key (the master secret before PII_ENCRYPTION_KEY existed) still decrypt.
export function decryptSensitiveField(value: string, masterSecret: string, legacySecret?: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (!raw.startsWith("enc:v1:")) return raw;
  const parts = raw.split(":");
  if (parts.length !== 5) return "";
  const secrets = [masterSecret, legacySecret].filter((s, i, all): s is string => Boolean(s) && all.indexOf(s) === i);
  for (const secret of secrets) {
    try {
      const iv = Buffer.from(parts[2], "hex");
      const authTag = Buffer.from(parts[3], "hex");
      const encrypted = Buffer.from(parts[4], "hex");
      const key = piiCipherKey(secret);
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      return decrypted.toString("utf8");
    } catch {
      // Try the next key; GCM authentication fails on a wrong key.
    }
  }
  return "";
}

export async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(32).toString("hex");
  const derived = await pbkdf2(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
  return { salt, hash: `${PBKDF2_HASH_TAG}$${PBKDF2_ITERATIONS}$${derived.toString("hex")}` };
}

// True when a stored hash should be replaced with a current one on the next successful login.
export function passwordHashNeedsUpgrade(storedHash: string): boolean {
  const tagged = PBKDF2_HASH_PATTERN.exec(storedHash);
  return !tagged || Number(tagged[1]) < PBKDF2_ITERATIONS;
}

async function derivedMatches(password: string, salt: string, iterations: number, expectedHex: string): Promise<boolean> {
  const expected = Buffer.from(expectedHex, "hex");
  let derived: Buffer;
  try {
    derived = await pbkdf2(password, salt, iterations, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
  } catch {
    // A cost the runtime cannot compute (above 100000 on Workers) cannot match; never turn it into a 503.
    return false;
  }
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export async function verifyPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  const tagged = PBKDF2_HASH_PATTERN.exec(expectedHash);
  if (tagged) {
    return derivedMatches(password, salt, Number(tagged[1]), tagged[2]);
  }
  let matched = false;
  for (const iterations of UNTAGGED_PBKDF2_ITERATIONS) {
    matched = (await derivedMatches(password, salt, iterations, expectedHash)) || matched;
  }
  return matched;
}

const DUMMY_SALT = "0".repeat(64);

// Same work as a current-format verification, so unknown e-mails are not faster than real accounts.
export async function burnPasswordCheck(password: string): Promise<void> {
  await pbkdf2(password, DUMMY_SALT, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
}

export function randomOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hmacHex(key: string, data: string): string {
  return crypto.createHmac("sha256", key).update(data).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function randomId(bytes = 16): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export interface SessionClaims {
  sub: string;
  v: number;
  iat: number;
  exp: number;
}

export function signSessionToken(key: string, claims: SessionClaims): string {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = crypto.createHmac("sha256", key).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySessionToken(key: string, token: string, nowMs: number): SessionClaims | null {
  if (typeof token !== "string" || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = crypto.createHmac("sha256", key).update(payload).digest("base64url");
  if (!safeEqualHex(signature, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionClaims;
    if (
      typeof claims.sub !== "string" ||
      typeof claims.v !== "number" ||
      typeof claims.exp !== "number" ||
      claims.exp <= nowMs
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}
