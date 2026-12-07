/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CustomerAddress } from "../../types/index.ts";

export interface CustomerRecord {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  passwordSalt: string;
  emailVerifiedAt: string | null;
  savedAddresses: CustomerAddress[];
  tokenVersion: number;
  lastLoginAt: string | null;
  anonymizedAt?: string | null;
  createdAt: string;
}

export type CustomerPatch = Partial<
  Pick<
    CustomerRecord,
    "fullName" | "passwordHash" | "passwordSalt" | "emailVerifiedAt" | "savedAddresses" | "lastLoginAt"
  >
>;

export type OtpPurpose = "verify_email" | "reset_password" | "admin_reset" | "admin_login";

export interface OtpRecord {
  id: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  pendingFullName?: string | null;
  pendingPasswordHash?: string | null;
  pendingPasswordSalt?: string | null;
  attempts: number;
  expiresAt: number;
  consumedAt: number | null;
  createdAt: number;
}

export interface ThrottleState {
  failures: number;
  lockedUntil: number | null;
}

export interface AuditEntry {
  event: string;
  email?: string | null;
  ip?: string | null;
  meta?: Record<string, unknown>;
}

export class EmailTakenError extends Error {
  constructor() {
    super("EMAIL_TAKEN");
  }
}

// Lock length grows by doubling for each failure past the threshold, capped at the counting window.
export function throttleLockMs(failures: number, maxFailures: number, windowSeconds: number, lockSeconds: number): number {
  const excess = Math.min(Math.max(0, failures - maxFailures), 20);
  return Math.min(windowSeconds, lockSeconds * 2 ** excess) * 1000;
}

export interface AuthStore {
  findCustomerByEmail(email: string): Promise<CustomerRecord | null>;
  findCustomerById(id: string): Promise<CustomerRecord | null>;
  createCustomer(input: {
    email: string;
    fullName: string;
    passwordHash: string;
    passwordSalt: string;
  }): Promise<CustomerRecord>;
  updateCustomer(id: string, patch: CustomerPatch): Promise<void>;
  anonymizeCustomer(id: string, email: string): Promise<void>;
  bumpTokenVersion(id: string): Promise<number>;
  createOtp(input: {
    email: string;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: number;
    pendingFullName?: string;
    pendingPasswordHash?: string;
    pendingPasswordSalt?: string;
  }): Promise<void>;
  getLatestOtp(email: string, purpose: OtpPurpose): Promise<OtpRecord | null>;
  bumpOtpAttempts(id: string): Promise<number>;
  consumeOtp(id: string): Promise<boolean>;
  getThrottle(key: string): Promise<ThrottleState | null>;
  registerFailure(
    key: string,
    maxFailures: number,
    windowSeconds: number,
    lockSeconds: number
  ): Promise<ThrottleState>;
  clearThrottle(key: string): Promise<void>;
  markCaptchaUsed(nonce: string, expiresAt: number): Promise<boolean>;
  writeAudit(entry: AuditEntry): Promise<void>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export interface AuthResult {
  status: number;
  body: Record<string, unknown>;
  session?: { token: string; maxAgeSeconds: number } | null;
  clearSession?: boolean;
}
