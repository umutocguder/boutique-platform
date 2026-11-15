/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { promisify } from "node:util";

const pbkdf2 = promisify(crypto.pbkdf2);

const PBKDF2_ITERATIONS = 100000;
const LEGACY_PBKDF2_ITERATIONS = 210000;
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

export function decryptSensitiveField(value: string, masterSecret: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (!raw.startsWith("enc:v1:")) return raw;
  const parts = raw.split(":");
  if (parts.length !== 5) return "";
  try {
    const iv = Buffer.from(parts[2], "hex");
    const authTag = Buffer.from(parts[3], "hex");
    const encrypted = Buffer.from(parts[4], "hex");
    const key = piiCipherKey(masterSecret);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(32).toString("hex");
  const derived = await pbkdf2(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
  return { salt, hash: derived.toString("hex") };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  const expected = Buffer.from(expectedHash, "hex");
  const derived = await pbkdf2(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
  if (derived.length === expected.length && crypto.timingSafeEqual(derived, expected)) {
    return true;
  }
  try {
    const legacyDerived = await pbkdf2(password, salt, LEGACY_PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST);
    if (legacyDerived.length === expected.length && crypto.timingSafeEqual(legacyDerived, expected)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

const DUMMY_SALT = "0".repeat(64);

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
