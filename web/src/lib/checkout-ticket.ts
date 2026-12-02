/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";

const TICKET_TTL_MS = 20 * 60 * 1000;

export interface CheckoutTicketPayload {
  orderNumber: string;
  totalKurus: number;
  couponCode: string;
  expiresAt: number;
}

function ticketSecret(masterSecret: string): Buffer {
  return crypto.createHmac("sha256", masterSecret).update("mb-checkout-ticket:v1").digest();
}

export function createCheckoutTicket(
  payload: Omit<CheckoutTicketPayload, "expiresAt">,
  masterSecret: string,
  nowMs = Date.now()
): string {
  const full: CheckoutTicketPayload = {
    orderNumber: payload.orderNumber,
    totalKurus: Math.round(payload.totalKurus),
    couponCode: payload.couponCode,
    expiresAt: nowMs + TICKET_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", ticketSecret(masterSecret)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyCheckoutTicket(
  token: unknown,
  masterSecret: string,
  nowMs = Date.now()
): CheckoutTicketPayload | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expected = crypto.createHmac("sha256", ticketSecret(masterSecret)).update(body).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<CheckoutTicketPayload>;
    if (
      typeof parsed.orderNumber !== "string" ||
      !/^MB-2026-[A-F0-9]{16,32}$/.test(parsed.orderNumber) ||
      typeof parsed.totalKurus !== "number" ||
      !Number.isInteger(parsed.totalKurus) ||
      typeof parsed.couponCode !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= nowMs
    ) {
      return null;
    }
    return parsed as CheckoutTicketPayload;
  } catch {
    return null;
  }
}
