/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { Order } from "../types/index.ts";
import type { PaymentAuditEntry } from "./d1/store-repository.ts";
import {
  orderConfirmationEmail,
  orderRefundedEmail,
  orderShippedEmail,
} from "./auth/email-templates.ts";
import { getEnv } from "./runtime-env.ts";
import { isLiveEmailProviderConfigured, ProductionMailer } from "./auth/mailer.ts";
import type { Mailer, MailMessage } from "./auth/types.ts";

const sharedMailer = new ProductionMailer();

async function safeSendOrderEmail(message: MailMessage | null): Promise<boolean> {
  if (!message || !message.to || message.to.endsWith(".invalid")) {
    return false;
  }
  if (!isLiveEmailProviderConfigured()) {
    return false;
  }
  try {
    await sharedMailer.send(message);
    return true;
  } catch (err) {
    console.error("[OrderMailer] Transactional email dispatch failed:", err);
    return false;
  }
}

export async function sendOrderConfirmationEmail(order: Order): Promise<boolean> {
  return safeSendOrderEmail(orderConfirmationEmail(order));
}

export async function sendOrderShippedEmail(order: Order): Promise<boolean> {
  return safeSendOrderEmail(orderShippedEmail(order));
}

export async function sendOrderRefundedEmail(order: Order): Promise<boolean> {
  return safeSendOrderEmail(orderRefundedEmail(order));
}

// Plain owner alert for a new payment_audit row. It carries no card data: PayTR's callback has none.
// Recipient is ALERT_EMAIL only (BoutiqueSettings has no contact email). Never throws.
export async function sendPaymentAuditAlert(entry: PaymentAuditEntry, mailer: Mailer = sharedMailer): Promise<boolean> {
  const to = getEnv("ALERT_EMAIL");
  if (!to || !isLiveEmailProviderConfigured()) {
    return false;
  }
  const text = [
    `Olay: ${entry.kind}`,
    `Sipariş no: ${entry.merchantOid}`,
    `PayTR durumu: ${entry.status || "-"}`,
    `Toplam tutar (kuruş): ${entry.totalAmount || "-"}`,
    `Ödenen tutar (kuruş): ${entry.paymentAmount || "-"}`,
    `Detay: ${entry.detail || "-"}`,
    `Zaman: ${new Date().toISOString()}`,
  ].join("\n");
  const html = `<pre style="font-family:sans-serif">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>`;
  try {
    await mailer.send({ to, subject: `Ödeme uyarısı: ${entry.kind}`, text, html });
    return true;
  } catch (err) {
    console.error("[OrderMailer] Payment alert dispatch failed:", err);
    return false;
  }
}
