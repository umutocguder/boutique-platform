/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import type { D1Database, R2BucketLike } from "./d1/types.ts";

export interface WorkerRuntimeBindings {
  DB?: D1Database;
  MEDIA_BUCKET?: R2BucketLike;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  [key: string]: unknown;
}

const workerContextStorage = new AsyncLocalStorage<WorkerRuntimeBindings>();

let testDbOverride: D1Database | null = null;
let localDevDbSingleton: D1Database | null = null;
let localDevDbPath: string | null = null;

export function runWithWorkerContext<T>(
  env: WorkerRuntimeBindings,
  fn: () => Promise<T>
): Promise<T> {
  return workerContextStorage.run(env || {}, fn);
}

export function getWorkerBindings(): WorkerRuntimeBindings | undefined {
  return workerContextStorage.getStore();
}

export function getEnv(name: string): string | undefined {
  const store = workerContextStorage.getStore();
  if (store && typeof store[name] === "string") {
    const val = (store[name] as string).trim();
    if (val.length > 0) return val;
  }
  if (typeof process !== "undefined" && process.env && typeof process.env[name] === "string") {
    const val = process.env[name]!.trim();
    if (val.length > 0) return val;
  }
  return undefined;
}

export function isCloudflareWorkerRuntime(): boolean {
  const store = workerContextStorage.getStore();
  if (store && (store.ASSETS || store.DB)) return true;
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    return true;
  }
  return false;
}

export function isProductionEnvironment(): boolean {
  if (isCloudflareWorkerRuntime()) return true;
  return getEnv("NODE_ENV") === "production";
}

export function requireSecretEnv(name: string, minLength = 32): string {
  const value = getEnv(name);
  if (!value || value.length < minLength) {
    throw new Error(`MISSING_OR_WEAK_SECRET:${name}`);
  }
  return value;
}

// shortcut: falls back to ADMIN_SESSION_SECRET only while CUSTOMER_SESSION_SECRET is unset; remove once every environment sets it.
export function resolveAdminSessionSecret(): string {
  return requireSecretEnv("ADMIN_SESSION_SECRET", 32);
}

export function resolveCustomerMasterSecret(): string {
  return requireSecretEnv("CUSTOMER_SESSION_SECRET", 32);
}

// Key for PII encryption: mandatory dedicated secret in production; in local dev/test falls back to the customer master secret.
export function resolvePiiEncryptionSecret(): string {
  if (isProductionEnvironment()) {
    return requireSecretEnv("PII_ENCRYPTION_KEY", 32);
  }
  const piiSecret = getEnv("PII_ENCRYPTION_KEY");
  if (piiSecret && piiSecret.length >= 32) {
    return piiSecret;
  }
  return resolveCustomerMasterSecret();
}

export function setTestD1Database(db: D1Database | null): void {
  testDbOverride = db;
}

export function getMediaBucket(): R2BucketLike | null {
  const store = workerContextStorage.getStore();
  if (store?.MEDIA_BUCKET) {
    return store.MEDIA_BUCKET;
  }
  return null;
}

export async function getD1Database(): Promise<D1Database> {
  const store = workerContextStorage.getStore();
  if (store?.DB) {
    return store.DB;
  }

  if (testDbOverride) {
    return testDbOverride;
  }

  const configuredDbPath = getEnv("SQLITE_DB_PATH");
  const selfHostedEnabled = getEnv("SELF_HOSTED_STORAGE") === "1" || Boolean(configuredDbPath);

  // Never allow local file fallback inside Cloudflare Workers or unconfigured production builds.
  if (isCloudflareWorkerRuntime() || (isProductionEnvironment() && !selfHostedEnabled)) {
    throw new Error("D1_BINDING_MISSING");
  }

  const fs = await import("node:fs");
  const path = await import("node:path");
  const dbPath = path.resolve(configuredDbPath || path.join(process.cwd(), ".data", "local.db"));
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  if (!localDevDbSingleton || localDevDbPath !== dbPath) {
    const { LocalSqliteD1Adapter, applyInitialSchemaToSqlite } = await import("./d1/sqlite-adapter.ts");
    const adapter = new LocalSqliteD1Adapter(dbPath);
    applyInitialSchemaToSqlite(adapter);
    localDevDbSingleton = adapter;
    localDevDbPath = dbPath;
  }

  return localDevDbSingleton;
}
