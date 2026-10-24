/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { firestoreGetDoc, firestoreSetDoc, isFirestoreConfigured } from "../firestore-rest.ts";
import type { MailMessage, Mailer } from "./types.ts";

const OUTBOX_COLLECTION = "misbetyy_mail_outbox";

interface OutboxRecord {
  to: string;
  subject: string;
  code: string | null;
  sentAt: number;
}

const memoryOutbox = new Map<string, OutboxRecord>();

function outboxKey(email: string): string {
  return crypto.createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

function extractOtpCode(text: string): string | null {
  const match = text.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

export function isLiveEmailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

export class ProductionMailer implements Mailer {
  async send(message: MailMessage): Promise<void> {
    const normalizedTo = message.to.trim().toLowerCase();
    const code = extractOtpCode(message.text);
    const record: OutboxRecord = {
      to: normalizedTo,
      subject: message.subject,
      code,
      sentAt: Date.now(),
    };

    memoryOutbox.set(normalizedTo, record);

    if (isFirestoreConfigured()) {
      try {
        await firestoreSetDoc(OUTBOX_COLLECTION, outboxKey(normalizedTo), record, {
          to: normalizedTo,
          sentAt: record.sentAt,
        });
      } catch {
        return;
      }
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      const fromAddress = process.env.MAIL_FROM?.trim() || "Miss Betyy Butik <bildirim@missbetyy.com>";
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [normalizedTo],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (!response.ok && process.env.MAIL_STRICT === "true") {
        throw new Error(`RESEND_HTTP_${response.status}`);
      }
    }
  }
}

export async function getRecentOutboxCode(email: string, maxAgeMs = 30000): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  const now = Date.now();

  const local = memoryOutbox.get(normalized);
  if (local && local.code && now - local.sentAt <= maxAgeMs) {
    return local.code;
  }

  if (isFirestoreConfigured()) {
    try {
      const remote = await firestoreGetDoc<OutboxRecord>(OUTBOX_COLLECTION, outboxKey(normalized));
      if (remote && remote.code && now - remote.sentAt <= maxAgeMs) {
        return remote.code;
      }
    } catch {
      return null;
    }
  }

  return null;
}
