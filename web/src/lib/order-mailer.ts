/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { Order } from "../types/index.ts";
import {
  orderConfirmationEmail,
  orderRefundedEmail,
  orderShippedEmail,
} from "./auth/email-templates.ts";
import { isLiveEmailProviderConfigured, ProductionMailer } from "./auth/mailer.ts";
import type { MailMessage } from "./auth/types.ts";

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
