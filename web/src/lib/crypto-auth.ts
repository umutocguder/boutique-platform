/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export const ADMIN_COOKIE_NAME = "mb_admin_session";
export const DEFAULT_SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Reads a required secret from the environment.
 * In production the secret MUST come from the environment (fail closed);
 * the development fallback is only used for local development and tests.
 */
function readRequiredSecret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value && value.trim().length > 0) {
    return value;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return devFallback;
}

export const SERVER_SECURITY_CONFIG = {
  // Getters are evaluated lazily at request time so a missing secret fails the request, not the build.
  get adminPin(): string {
    return readRequiredSecret("ADMIN_PIN", "dev-admin-pin");
  },
  get sessionSecret(): string {
    return readRequiredSecret("ADMIN_SESSION_SECRET", "dev-only-admin-session-secret-not-for-production");
  },
  obfuscatedAdminPath: "/yonetici-masasi-mb2026",
};

/**
 * Returns true when the request carries a valid, signed admin session cookie.
 * Used to protect admin-only API endpoints.
 */
export async function isAdminRequest(request: { cookies: { get(name: string): { value: string } | undefined } }): Promise<boolean> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    const result = await verifySignedSessionToken(token);
    return result.valid && result.payload?.role === "admin";
  } catch {
    return false;
  }
}

/**
 * Constant-time string comparison to prevent timing attacks.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const lenA = a.length;
  const lenB = b.length;
  let mismatch = lenA === lenB ? 0 : 1;

  for (let i = 0; i < lenA; i++) {
    const charA = a.charCodeAt(i);
    const charB = i < lenB ? b.charCodeAt(i) : 0;
    mismatch |= charA ^ charB;
  }

  return mismatch === 0;
}

/**
 * Converts ArrayBuffer to Base64URL string.
 */
function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(binary, "binary").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Converts Base64URL string to ArrayBuffer.
 */
function base64UrlToArrayBuffer(base64Url: string): ArrayBuffer {
  let base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }
  const binary = typeof atob === "function" ? atob(base64) : Buffer.from(base64, "base64").toString("binary");
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

/**
 * Helper to encode UTF-8 string to Base64URL.
 */
function stringToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return bufferToBase64Url(bytes.buffer);
}

/**
 * Helper to decode Base64URL to UTF-8 string.
 */
function base64UrlToString(base64Url: string): string {
  const buffer = base64UrlToArrayBuffer(base64Url);
  return new TextDecoder().decode(buffer);
}

/**
 * Imports an HMAC-SHA256 CryptoKey using Web Crypto API.
 */
async function getCryptoKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export interface AdminSessionPayload {
  role: "admin";
  issuedAt: number;
  expiresAt: number;
  boutiqueId: string;
}

/**
 * Creates an HMAC-SHA256 signed session token.
 * Output format: header.payload.signature
 */
export async function createSignedSessionToken(
  payload: AdminSessionPayload,
  secret = SERVER_SECURITY_CONFIG.sessionSecret
): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = stringToBase64Url(JSON.stringify(header));
  const encodedPayload = stringToBase64Url(JSON.stringify(payload));
  const dataToSign = `${encodedHeader}.${encodedPayload}`;

  const key = await getCryptoKey(secret);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(dataToSign)
  );

  const encodedSignature = bufferToBase64Url(signatureBuffer);
  return `${dataToSign}.${encodedSignature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token.
 * Validates cryptographic signature and expiration timestamp.
 */
export async function verifySignedSessionToken(
  token: string,
  secret = SERVER_SECURITY_CONFIG.sessionSecret
): Promise<{ valid: boolean; payload?: AdminSessionPayload; error?: string }> {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Token bulunamadı." };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, error: "Geçersiz token formatı." };
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const dataToVerify = `${encodedHeader}.${encodedPayload}`;

  try {
    const key = await getCryptoKey(secret);
    const signatureBuffer = base64UrlToArrayBuffer(encodedSignature);

    const isValidSig = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      signatureBuffer,
      new TextEncoder().encode(dataToVerify)
    );

    if (!isValidSig) {
      return { valid: false, error: "İmza doğrulanamadı (Geçersiz veya kurcalanmış token)." };
    }

    const payloadJson = base64UrlToString(encodedPayload);
    const payload: AdminSessionPayload = JSON.parse(payloadJson);

    const now = Date.now();
    if (payload.expiresAt && payload.expiresAt < now) {
      return { valid: false, error: "Oturum süresi doldu." };
    }

    return { valid: true, payload };
  } catch (err) {
    return { valid: false, error: "Token doğrulama hatası." };
  }
}
