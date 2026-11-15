/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { getEnv } from "./runtime-env.ts";

interface ServiceAccountCredentials {
  project_id: string;
  client_email: string;
  private_key: string;
}

interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
}

let cachedCredentials: ServiceAccountCredentials | null | undefined;
let cachedToken: TokenCache | null = null;

function loadCredentials(): ServiceAccountCredentials | null {
  const raw = getEnv("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!raw) {
    cachedCredentials = null;
    return null;
  }
  if (cachedCredentials) return cachedCredentials;
  try {
    const cleaned = raw.trim().replace(/^['"]|['"]$/g, "");
    const parsed = JSON.parse(cleaned) as ServiceAccountCredentials;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      cachedCredentials = null;
      return null;
    }
    parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    cachedCredentials = parsed;
    return parsed;
  } catch {
    cachedCredentials = null;
    return null;
  }
}

export function isFirestoreConfigured(): boolean {
  return loadCredentials() !== null;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const buf = Buffer.from(b64, "base64");
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

async function getAccessToken(): Promise<{ token: string; projectId: string }> {
  const creds = loadCredentials();
  if (!creds) {
    throw new Error("FIRESTORE_NOT_CONFIGURED");
  }

  const nowMs = Date.now();
  if (cachedToken && cachedToken.expiresAtMs - nowMs > 5 * 60 * 1000) {
    return { token: cachedToken.accessToken, projectId: creds.project_id };
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claimSet = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      sub: creds.client_email,
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp,
      scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/cloud-platform",
    })
  ).toString("base64url");

  const signingInput = `${header}.${claimSet}`;
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const rawSig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const signature = Buffer.from(rawSig).toString("base64url");
  const assertion = `${signingInput}.${signature}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${assertion}`,
  });

  if (!response.ok) {
    throw new Error(`FIRESTORE_AUTH_ERROR_${response.status}`);
  }

  const data = (await response.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: nowMs + (data.expires_in ?? 3600) * 1000,
  };

  return { token: cachedToken.accessToken, projectId: creds.project_id };
}

function baseUrl(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

export interface FirestoreScalarMap {
  [key: string]: string | number | boolean | null;
}

function toFirestoreFields<T>(data: T, scalars: FirestoreScalarMap = {}) {
  const fields: Record<string, Record<string, unknown>> = {
    payload: { stringValue: JSON.stringify(data) },
  };
  for (const [key, value] of Object.entries(scalars)) {
    if (value === null || value === undefined) {
      fields[key] = { nullValue: null };
    } else if (typeof value === "string") {
      fields[key] = { stringValue: value };
    } else if (typeof value === "number") {
      fields[key] = Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    } else if (typeof value === "boolean") {
      fields[key] = { booleanValue: value };
    }
  }
  return { fields };
}

interface RawFirestoreDocument {
  fields?: Record<string, { stringValue?: string }>;
  updateTime?: string;
}

function parseFirestoreDoc<T>(doc: RawFirestoreDocument | null): T | null {
  if (!doc || !doc.fields || !doc.fields.payload || typeof doc.fields.payload.stringValue !== "string") {
    return null;
  }
  try {
    return JSON.parse(doc.fields.payload.stringValue) as T;
  } catch {
    return null;
  }
}

export async function firestoreGetDocWithMeta<T>(
  collection: string,
  docId: string
): Promise<{ data: T; updateTime: string } | null> {
  const { token, projectId } = await getAccessToken();
  const url = `${baseUrl(projectId)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`FIRESTORE_GET_ERROR_${res.status}`);
  }
  const doc = (await res.json()) as RawFirestoreDocument;
  const parsed = parseFirestoreDoc<T>(doc);
  if (parsed === null || !doc.updateTime) return null;
  return { data: parsed, updateTime: doc.updateTime };
}

export async function firestoreGetDoc<T>(collection: string, docId: string): Promise<T | null> {
  const result = await firestoreGetDocWithMeta<T>(collection, docId);
  return result ? result.data : null;
}

export async function firestoreSetDoc<T>(
  collection: string,
  docId: string,
  data: T,
  scalars: FirestoreScalarMap = {},
  preconditionUpdateTime?: string
): Promise<boolean> {
  const { token, projectId } = await getAccessToken();
  const query = preconditionUpdateTime
    ? `?currentDocument.updateTime=${encodeURIComponent(preconditionUpdateTime)}`
    : "";
  const url = `${baseUrl(projectId)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}${query}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(toFirestoreFields(data, scalars)),
  });
  if (preconditionUpdateTime && (res.status === 400 || res.status === 409 || res.status === 412)) {
    return false;
  }
  if (!res.ok) {
    throw new Error(`FIRESTORE_SET_ERROR_${res.status}`);
  }
  return true;
}

export async function firestoreCreateDocIfAbsent<T>(
  collection: string,
  docId: string,
  data: T,
  scalars: FirestoreScalarMap = {}
): Promise<boolean> {
  const { token, projectId } = await getAccessToken();
  const url = `${baseUrl(projectId)}/${encodeURIComponent(collection)}?documentId=${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(toFirestoreFields(data, scalars)),
  });
  if (res.status === 409) return false;
  if (!res.ok) {
    throw new Error(`FIRESTORE_CREATE_ERROR_${res.status}`);
  }
  return true;
}

export async function firestoreDeleteDoc(collection: string, docId: string): Promise<void> {
  const { token, projectId } = await getAccessToken();
  const url = `${baseUrl(projectId)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return;
  if (!res.ok) {
    throw new Error(`FIRESTORE_DELETE_ERROR_${res.status}`);
  }
}

export async function firestoreListDocs<T>(collection: string, pageSize = 200): Promise<T[]> {
  const { token, projectId } = await getAccessToken();
  const url = `${baseUrl(projectId)}/${encodeURIComponent(collection)}?pageSize=${pageSize}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    throw new Error(`FIRESTORE_LIST_ERROR_${res.status}`);
  }
  const body = (await res.json()) as { documents?: RawFirestoreDocument[] };
  const docs = body.documents ?? [];
  const results: T[] = [];
  for (const doc of docs) {
    const parsed = parseFirestoreDoc<T>(doc);
    if (parsed !== null) results.push(parsed);
  }
  return results;
}
