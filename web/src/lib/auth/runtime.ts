/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isFirestoreConfigured } from "../firestore-rest.ts";
import { anonymizeCustomerOrders } from "../order-store.ts";
import { randomId } from "./crypto.ts";
import { FirestoreAuthStore } from "./firestore-store.ts";
import { ProductionMailer } from "./mailer.ts";
import { createAuthService } from "./service.ts";
import type { AuthService } from "./service.ts";
import { EmailTakenError } from "./types.ts";
import type {
  AuditEntry,
  AuthResult,
  AuthStore,
  CustomerPatch,
  CustomerRecord,
  OtpPurpose,
  OtpRecord,
  ThrottleState,
} from "./types.ts";

export const CUSTOMER_SESSION_COOKIE = "mb_customer_session";

class FallbackMemoryAuthStore implements AuthStore {
  private customers = new Map<string, CustomerRecord>();
  private otps: OtpRecord[] = [];
  private throttles = new Map<string, { failures: number; windowStartedAt: number; lockedUntil: number | null }>();
  private captchaUsed = new Map<string, number>();

  async findCustomerByEmail(email: string): Promise<CustomerRecord | null> {
    for (const customer of this.customers.values()) {
      if (customer.email === email) return { ...customer };
    }
    return null;
  }

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    const customer = this.customers.get(id);
    return customer ? { ...customer } : null;
  }

  async createCustomer(input: {
    email: string;
    fullName: string;
    passwordHash: string;
    passwordSalt: string;
  }): Promise<CustomerRecord> {
    for (const customer of this.customers.values()) {
      if (customer.email === input.email) throw new EmailTakenError();
    }
    const record: CustomerRecord = {
      id: `cust-${randomId(12)}`,
      email: input.email,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      emailVerifiedAt: null,
      savedAddresses: [],
      tokenVersion: 0,
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
    };
    this.customers.set(record.id, record);
    return { ...record };
  }

  async updateCustomer(id: string, patch: CustomerPatch): Promise<void> {
    const customer = this.customers.get(id);
    if (customer) Object.assign(customer, patch);
  }

  async anonymizeCustomer(id: string, _email: string): Promise<void> {
    const customer = this.customers.get(id);
    if (!customer) return;
    customer.email = `deleted_${id}@anonymized.local`;
    customer.fullName = "KVKK Kapsamında Anonim";
    customer.passwordHash = "";
    customer.passwordSalt = "";
    customer.emailVerifiedAt = null;
    customer.savedAddresses = [];
    customer.tokenVersion += 1;
    customer.anonymizedAt = new Date().toISOString();
  }

  async bumpTokenVersion(id: string): Promise<number> {
    const customer = this.customers.get(id);
    if (!customer) return 0;
    customer.tokenVersion += 1;
    return customer.tokenVersion;
  }

  async createOtp(input: {
    email: string;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: number;
  }): Promise<void> {
    const now = Date.now();
    for (const otp of this.otps) {
      if (otp.email === input.email && otp.purpose === input.purpose && !otp.consumedAt) {
        otp.consumedAt = now;
      }
    }
    this.otps.push({
      id: `otp-${randomId(8)}`,
      email: input.email,
      purpose: input.purpose,
      codeHash: input.codeHash,
      attempts: 0,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: now,
    });
  }

  async getLatestOtp(email: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
    const matches = this.otps.filter((otp) => otp.email === email && otp.purpose === purpose);
    const latest = matches[matches.length - 1];
    return latest ? { ...latest } : null;
  }

  async bumpOtpAttempts(id: string): Promise<number> {
    const otp = this.otps.find((item) => item.id === id);
    if (!otp) return 0;
    otp.attempts += 1;
    return otp.attempts;
  }

  async consumeOtp(id: string): Promise<boolean> {
    const otp = this.otps.find((item) => item.id === id);
    if (!otp || otp.consumedAt) return false;
    otp.consumedAt = Date.now();
    return true;
  }

  async getThrottle(key: string): Promise<ThrottleState | null> {
    const entry = this.throttles.get(key);
    return entry ? { failures: entry.failures, lockedUntil: entry.lockedUntil } : null;
  }

  async registerFailure(
    key: string,
    maxFailures: number,
    windowSeconds: number,
    lockSeconds: number
  ): Promise<ThrottleState> {
    const now = Date.now();
    const entry = this.throttles.get(key);
    if (!entry || entry.windowStartedAt < now - windowSeconds * 1000) {
      this.throttles.set(key, {
        failures: 1,
        windowStartedAt: now,
        lockedUntil: entry ? entry.lockedUntil : null,
      });
    } else {
      entry.failures += 1;
    }
    const current = this.throttles.get(key)!;
    if (current.failures >= maxFailures) {
      current.lockedUntil = now + lockSeconds * 1000;
    }
    return { failures: current.failures, lockedUntil: current.lockedUntil };
  }

  async clearThrottle(key: string): Promise<void> {
    this.throttles.delete(key);
  }

  async markCaptchaUsed(nonce: string, expiresAt: number): Promise<boolean> {
    if (this.captchaUsed.has(nonce)) return false;
    this.captchaUsed.set(nonce, expiresAt);
    return true;
  }

  async writeAudit(_entry: AuditEntry): Promise<void> {
    return;
  }
}

let cachedService: AuthService | null = null;
let cachedStoreMode: "firestore" | "memory" | null = null;

export function resolveMasterSecret(): string {
  const configured = process.env.CUSTOMER_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (configured && configured.trim().length >= 32) {
    return configured.trim();
  }
  const salt = process.env.PAYTR_MERCHANT_SALT || process.env.PAYTR_MERCHANT_KEY || "misbetyy";
  return `mb-prod-customer-session-secret-${salt}-2026-11hopem-secure`;
}

export function getAuthService(): AuthService {
  const desiredMode = isFirestoreConfigured() ? "firestore" : "memory";
  if (cachedService && cachedStoreMode === desiredMode) {
    return cachedService;
  }
  const store: AuthStore = desiredMode === "firestore" ? new FirestoreAuthStore() : new FallbackMemoryAuthStore();
  const mailer = new ProductionMailer();
  cachedService = createAuthService({
    store,
    mailer,
    masterSecret: resolveMasterSecret(),
    requireCaptcha: true,
    autoVerifyOnRegister: false,
    onAccountAnonymized: async (email, phones) => {
      await anonymizeCustomerOrders(email, phones);
    },
  });
  cachedStoreMode = desiredMode;
  return cachedService;
}

export function getRequestIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

export function getSessionTokenFromRequest(request: NextRequest): string | undefined {
  const cookieToken = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export async function toNextResponse(
  result: AuthResult,
  _previewEmail?: unknown
): Promise<NextResponse> {
  const response = NextResponse.json(result.body, { status: result.status });

  if (result.session) {
    response.cookies.set(CUSTOMER_SESSION_COOKIE, result.session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: result.session.maxAgeSeconds,
    });
  } else if (result.clearSession) {
    response.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
