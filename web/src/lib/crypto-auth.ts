/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export const ADMIN_COOKIE_NAME = "mb_admin_session";
export const DEFAULT_SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

function getAdminSessionSecret(): string {
  const val =
    (typeof process !== "undefined" &&
      process.env &&
      process.env.ADMIN_SESSION_SECRET?.trim()) ||
    "";
  if (val.length >= 32) return val;
  throw new Error("MISSING_OR_WEAK_SECRET:ADMIN_SESSION_SECRET");
}

export const SERVER_SECURITY_CONFIG = {
  get sessionSecret(): string {
    return getAdminSessionSecret();
  },
  obfuscatedAdminPath: "/yonetici-masasi-mb2026",
};

export interface AdminSessionPayload {
  role: "admin";
  sub?: string;
  email?: string;
  tokenVersion?: number;
  issuedAt: number;
  expiresAt: number;
  boutiqueId: string;
}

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

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(binary, "binary").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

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

function stringToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return bufferToBase64Url(bytes.buffer);
}

function base64UrlToString(base64Url: string): string {
  const buffer = base64UrlToArrayBuffer(base64Url);
  return new TextDecoder().decode(buffer);
}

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

export async function createSignedSessionToken(
  payload: AdminSessionPayload,
  secret?: string
): Promise<string> {
  const resolvedSecret = secret ?? SERVER_SECURITY_CONFIG.sessionSecret;
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = stringToBase64Url(JSON.stringify(header));
  const encodedPayload = stringToBase64Url(JSON.stringify(payload));
  const dataToSign = `${encodedHeader}.${encodedPayload}`;

  const key = await getCryptoKey(resolvedSecret);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(dataToSign)
  );

  const encodedSignature = bufferToBase64Url(signatureBuffer);
  return `${dataToSign}.${encodedSignature}`;
}

export async function verifySignedSessionToken(
  token: string,
  secret?: string
): Promise<{ valid: boolean; payload?: AdminSessionPayload; error?: string }> {
  if (!token || typeof token !== "string" || token.length > 1024) {
    return { valid: false, error: "Token bulunamadı." };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, error: "Geçersiz token formatı." };
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const dataToVerify = `${encodedHeader}.${encodedPayload}`;

  try {
    const resolvedSecret = secret ?? SERVER_SECURITY_CONFIG.sessionSecret;
    if (typeof resolvedSecret !== "string" || resolvedSecret.length < 32) {
      return { valid: false, error: "Oturum gizli anahtarı geçersiz." };
    }
    const key = await getCryptoKey(resolvedSecret);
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
    if (
      !payload ||
      typeof payload !== "object" ||
      payload.role !== "admin" ||
      typeof payload.expiresAt !== "number" ||
      !Number.isFinite(payload.expiresAt) ||
      payload.expiresAt <= now
    ) {
      return { valid: false, error: "Oturum süresi doldu veya geçersiz." };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Token doğrulama hatası." };
  }
}
