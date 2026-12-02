/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { EmailTakenError, throttleLockMs } from "../../src/lib/auth/types.ts";
import type {
  AuditEntry,
  AuthStore,
  CustomerPatch,
  CustomerRecord,
  MailMessage,
  Mailer,
  OtpPurpose,
  OtpRecord,
  ThrottleState,
} from "../../src/lib/auth/types.ts";

export class MemoryAuthStore implements AuthStore {
  customers = new Map<string, CustomerRecord>();
  otps: OtpRecord[] = [];
  throttles = new Map<string, { failures: number; windowStartedAt: number; lockedUntil: number | null }>();
  captchaUsed = new Map<string, number>();
  audit: AuditEntry[] = [];
  now: () => number;
  private counter = 0;

  constructor(now: () => number) {
    this.now = now;
  }

  async findCustomerByEmail(email: string) {
    for (const customer of this.customers.values()) {
      if (customer.email === email) return { ...customer };
    }
    return null;
  }

  async findCustomerById(id: string) {
    const customer = this.customers.get(id);
    return customer ? { ...customer } : null;
  }

  async createCustomer(input: { email: string; fullName: string; passwordHash: string; passwordSalt: string }) {
    for (const customer of this.customers.values()) {
      if (customer.email === input.email) throw new EmailTakenError();
    }
    const record: CustomerRecord = {
      id: `cust-${++this.counter}`,
      email: input.email,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      emailVerifiedAt: null,
      savedAddresses: [],
      tokenVersion: 0,
      lastLoginAt: null,
      createdAt: new Date(this.now()).toISOString(),
    };
    this.customers.set(record.id, record);
    return { ...record };
  }

  async updateCustomer(id: string, patch: CustomerPatch) {
    const customer = this.customers.get(id);
    if (customer) Object.assign(customer, patch);
  }

  async anonymizeCustomer(id: string, _email: string) {
    const customer = this.customers.get(id);
    if (!customer) return;
    customer.email = `deleted_${id}@anonymized.local`;
    customer.fullName = "KVKK Kapsamında Anonim";
    customer.passwordHash = "";
    customer.passwordSalt = "";
    customer.emailVerifiedAt = null;
    customer.savedAddresses = [];
    customer.tokenVersion += 1;
    customer.anonymizedAt = new Date(this.now()).toISOString();
  }

  async bumpTokenVersion(id: string) {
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
    pendingFullName?: string;
    pendingPasswordHash?: string;
    pendingPasswordSalt?: string;
  }) {
    for (const otp of this.otps) {
      if (otp.email === input.email && otp.purpose === input.purpose && !otp.consumedAt) {
        otp.consumedAt = this.now();
      }
    }
    this.otps.push({
      id: `otp-${++this.counter}`,
      email: input.email,
      purpose: input.purpose,
      codeHash: input.codeHash,
      pendingFullName: input.pendingFullName ?? null,
      pendingPasswordHash: input.pendingPasswordHash ?? null,
      pendingPasswordSalt: input.pendingPasswordSalt ?? null,
      attempts: 0,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: this.now(),
    });
  }

  async getLatestOtp(email: string, purpose: OtpPurpose) {
    const matches = this.otps.filter((otp) => otp.email === email && otp.purpose === purpose);
    const latest = matches[matches.length - 1];
    return latest ? { ...latest } : null;
  }

  async bumpOtpAttempts(id: string) {
    const otp = this.otps.find((item) => item.id === id);
    if (!otp) return 0;
    otp.attempts += 1;
    return otp.attempts;
  }

  async consumeOtp(id: string) {
    const otp = this.otps.find((item) => item.id === id);
    if (!otp || otp.consumedAt) return false;
    otp.consumedAt = this.now();
    return true;
  }

  async getThrottle(key: string): Promise<ThrottleState | null> {
    const entry = this.throttles.get(key);
    return entry ? { failures: entry.failures, lockedUntil: entry.lockedUntil } : null;
  }

  async registerFailure(key: string, maxFailures: number, windowSeconds: number, lockSeconds: number) {
    const now = this.now();
    const entry = this.throttles.get(key);
    if (!entry || entry.windowStartedAt < now - windowSeconds * 1000) {
      this.throttles.set(key, { failures: 1, windowStartedAt: now, lockedUntil: entry ? entry.lockedUntil : null });
    } else {
      entry.failures += 1;
    }
    const current = this.throttles.get(key)!;
    if (current.failures >= maxFailures) {
      const candidate = now + throttleLockMs(current.failures, maxFailures, windowSeconds, lockSeconds);
      current.lockedUntil = Math.max(current.lockedUntil ?? 0, candidate);
    }
    return { failures: current.failures, lockedUntil: current.lockedUntil };
  }

  async clearThrottle(key: string) {
    this.throttles.delete(key);
  }

  async markCaptchaUsed(nonce: string, expiresAt: number) {
    if (this.captchaUsed.has(nonce)) return false;
    this.captchaUsed.set(nonce, expiresAt);
    return true;
  }

  async writeAudit(entry: AuditEntry) {
    this.audit.push(entry);
  }
}

export class CapturingMailer implements Mailer {
  sent: MailMessage[] = [];
  failNext = false;

  async send(message: MailMessage) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("mail provider down");
    }
    this.sent.push(message);
  }

  lastCode(to: string): string {
    const matches = this.sent.filter((message) => message.to === to);
    const last = matches[matches.length - 1];
    const found = last ? last.text.match(/\b(\d{6})\b/) : null;
    if (!found) throw new Error(`no code mail for ${to}`);
    return found[1];
  }
}
