/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import {
  firestoreCreateDocIfAbsent,
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreGetDocWithMeta,
  firestoreSetDoc,
} from "../firestore-rest.ts";
import { randomId } from "./crypto.ts";
import { EmailTakenError } from "./types.ts";
import type {
  AuditEntry,
  AuthStore,
  CustomerPatch,
  CustomerRecord,
  OtpPurpose,
  OtpRecord,
  ThrottleState,
} from "./types.ts";

const CUSTOMERS_COLLECTION = "misbetyy_customers";
const EMAIL_INDEX_COLLECTION = "misbetyy_customer_emails";
const OTPS_COLLECTION = "misbetyy_otps";
const THROTTLES_COLLECTION = "misbetyy_throttles";
const CAPTCHAS_COLLECTION = "misbetyy_captchas";
const AUDIT_COLLECTION = "security_audit_logs";

interface EmailIndexDoc {
  customerId: string;
  email: string;
}

interface StoredThrottle {
  failures: number;
  windowStartedAt: number;
  lockedUntil: number | null;
}

function hashKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function otpSlotKey(email: string, purpose: OtpPurpose): string {
  return hashKey(`${email}:${purpose}`);
}

export class FirestoreAuthStore implements AuthStore {
  private now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  async findCustomerByEmail(email: string): Promise<CustomerRecord | null> {
    const emailKey = hashKey(email);
    const indexDoc = await firestoreGetDoc<EmailIndexDoc>(EMAIL_INDEX_COLLECTION, emailKey);
    if (!indexDoc || !indexDoc.customerId) return null;
    return this.findCustomerById(indexDoc.customerId);
  }

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    return firestoreGetDoc<CustomerRecord>(CUSTOMERS_COLLECTION, id);
  }

  async createCustomer(input: {
    email: string;
    fullName: string;
    passwordHash: string;
    passwordSalt: string;
  }): Promise<CustomerRecord> {
    const emailKey = hashKey(input.email);
    const id = `cust-${randomId(12)}`;
    const nowIso = new Date(this.now()).toISOString();

    const reserved = await firestoreCreateDocIfAbsent<EmailIndexDoc>(
      EMAIL_INDEX_COLLECTION,
      emailKey,
      { customerId: id, email: input.email },
      { customerId: id, email: input.email }
    );

    if (!reserved) {
      throw new EmailTakenError();
    }

    const record: CustomerRecord = {
      id,
      email: input.email,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      emailVerifiedAt: null,
      savedAddresses: [],
      tokenVersion: 0,
      lastLoginAt: null,
      createdAt: nowIso,
    };

    await firestoreSetDoc(CUSTOMERS_COLLECTION, id, record, {
      email: record.email,
      createdAt: record.createdAt,
    });

    return record;
  }

  async updateCustomer(id: string, patch: CustomerPatch): Promise<void> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const meta = await firestoreGetDocWithMeta<CustomerRecord>(CUSTOMERS_COLLECTION, id);
      if (!meta) return;
      const updated: CustomerRecord = { ...meta.data, ...patch };
      const saved = await firestoreSetDoc(
        CUSTOMERS_COLLECTION,
        id,
        updated,
        { email: updated.email, createdAt: updated.createdAt },
        meta.updateTime
      );
      if (saved) return;
    }
  }

  async anonymizeCustomer(id: string, email: string): Promise<void> {
    const emailKey = hashKey(email);
    try {
      await firestoreDeleteDoc(EMAIL_INDEX_COLLECTION, emailKey);
    } catch {}

    const anonymizedEmail = `deleted_${hashKey(`${id}:${this.now()}`).slice(0, 16)}@anonymized.local`;
    const nowIso = new Date(this.now()).toISOString();
    for (let attempt = 0; attempt < 4; attempt++) {
      const meta = await firestoreGetDocWithMeta<CustomerRecord>(CUSTOMERS_COLLECTION, id);
      if (!meta) return;
      const updated: CustomerRecord = {
        ...meta.data,
        email: anonymizedEmail,
        fullName: "KVKK Kapsamında Anonim",
        passwordHash: "",
        passwordSalt: "",
        emailVerifiedAt: null,
        savedAddresses: [],
        tokenVersion: (meta.data.tokenVersion || 0) + 1,
        anonymizedAt: nowIso,
      };
      const saved = await firestoreSetDoc(
        CUSTOMERS_COLLECTION,
        id,
        updated,
        { email: updated.email, createdAt: updated.createdAt },
        meta.updateTime
      );
      if (saved) return;
    }
  }

  async bumpTokenVersion(id: string): Promise<number> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const meta = await firestoreGetDocWithMeta<CustomerRecord>(CUSTOMERS_COLLECTION, id);
      if (!meta) return 0;
      const nextVersion = (meta.data.tokenVersion || 0) + 1;
      const updated: CustomerRecord = { ...meta.data, tokenVersion: nextVersion };
      const saved = await firestoreSetDoc(
        CUSTOMERS_COLLECTION,
        id,
        updated,
        { email: updated.email, createdAt: updated.createdAt },
        meta.updateTime
      );
      if (saved) return nextVersion;
    }
    return 0;
  }

  async createOtp(input: {
    email: string;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: number;
  }): Promise<void> {
    const slot = otpSlotKey(input.email, input.purpose);
    const createdAt = this.now();
    const record: OtpRecord = {
      id: `${slot}.${randomId(8)}`,
      email: input.email,
      purpose: input.purpose,
      codeHash: input.codeHash,
      attempts: 0,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt,
    };
    await firestoreSetDoc(OTPS_COLLECTION, slot, record, {
      email: input.email,
      purpose: input.purpose,
      expiresAt: input.expiresAt,
    });
  }

  async getLatestOtp(email: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
    const slot = otpSlotKey(email, purpose);
    return firestoreGetDoc<OtpRecord>(OTPS_COLLECTION, slot);
  }

  async bumpOtpAttempts(id: string): Promise<number> {
    const slot = id.split(".")[0];
    if (!slot) return 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      const meta = await firestoreGetDocWithMeta<OtpRecord>(OTPS_COLLECTION, slot);
      if (!meta || meta.data.id !== id) return 0;
      const attempts = meta.data.attempts + 1;
      const updated: OtpRecord = { ...meta.data, attempts };
      const saved = await firestoreSetDoc(
        OTPS_COLLECTION,
        slot,
        updated,
        { email: updated.email, purpose: updated.purpose, expiresAt: updated.expiresAt },
        meta.updateTime
      );
      if (saved) return attempts;
    }
    return 999;
  }

  async consumeOtp(id: string): Promise<boolean> {
    const slot = id.split(".")[0];
    if (!slot) return false;
    const meta = await firestoreGetDocWithMeta<OtpRecord>(OTPS_COLLECTION, slot);
    if (!meta || meta.data.id !== id || meta.data.consumedAt !== null) return false;
    const updated: OtpRecord = { ...meta.data, consumedAt: this.now() };
    return firestoreSetDoc(
      OTPS_COLLECTION,
      slot,
      updated,
      { email: updated.email, purpose: updated.purpose, expiresAt: updated.expiresAt },
      meta.updateTime
    );
  }

  async getThrottle(key: string): Promise<ThrottleState | null> {
    const docId = hashKey(key);
    const stored = await firestoreGetDoc<StoredThrottle>(THROTTLES_COLLECTION, docId);
    if (!stored) return null;
    return { failures: stored.failures, lockedUntil: stored.lockedUntil };
  }

  async registerFailure(
    key: string,
    maxFailures: number,
    windowSeconds: number,
    lockSeconds: number
  ): Promise<ThrottleState> {
    const docId = hashKey(key);
    for (let attempt = 0; attempt < 5; attempt++) {
      const now = this.now();
      const meta = await firestoreGetDocWithMeta<StoredThrottle>(THROTTLES_COLLECTION, docId);

      if (!meta) {
        const initial: StoredThrottle = {
          failures: 1,
          windowStartedAt: now,
          lockedUntil: 1 >= maxFailures ? now + lockSeconds * 1000 : null,
        };
        const created = await firestoreCreateDocIfAbsent(THROTTLES_COLLECTION, docId, initial, {
          failures: initial.failures,
          lockedUntil: initial.lockedUntil ?? 0,
        });
        if (created) {
          return { failures: initial.failures, lockedUntil: initial.lockedUntil };
        }
        continue;
      }

      const existing = meta.data;
      let next: StoredThrottle;
      if (existing.windowStartedAt < now - windowSeconds * 1000) {
        next = {
          failures: 1,
          windowStartedAt: now,
          lockedUntil: existing.lockedUntil && existing.lockedUntil > now ? existing.lockedUntil : null,
        };
      } else {
        next = {
          failures: existing.failures + 1,
          windowStartedAt: existing.windowStartedAt,
          lockedUntil: existing.lockedUntil,
        };
      }

      if (next.failures >= maxFailures) {
        next.lockedUntil = now + lockSeconds * 1000;
      }

      const saved = await firestoreSetDoc(
        THROTTLES_COLLECTION,
        docId,
        next,
        { failures: next.failures, lockedUntil: next.lockedUntil ?? 0 },
        meta.updateTime
      );
      if (saved) {
        return { failures: next.failures, lockedUntil: next.lockedUntil };
      }
    }

    const fallbackLockedUntil = this.now() + lockSeconds * 1000;
    return { failures: maxFailures, lockedUntil: fallbackLockedUntil };
  }

  async clearThrottle(key: string): Promise<void> {
    const docId = hashKey(key);
    await firestoreDeleteDoc(THROTTLES_COLLECTION, docId);
  }

  async markCaptchaUsed(nonce: string, expiresAt: number): Promise<boolean> {
    return firestoreCreateDocIfAbsent(
      CAPTCHAS_COLLECTION,
      nonce,
      { nonce, expiresAt },
      { expiresAt }
    );
  }

  async writeAudit(entry: AuditEntry): Promise<void> {
    const docId = `${this.now()}-${randomId(6)}`;
    const record = {
      ...entry,
      project: "boutique-platform",
      timestamp: new Date(this.now()).toISOString(),
    };
    await firestoreSetDoc(AUDIT_COLLECTION, docId, record, {
      event: entry.event,
      email: entry.email ?? "",
      timestamp: record.timestamp,
    });
  }
}
