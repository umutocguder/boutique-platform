/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CustomerUser, Order } from "../types/index.ts";

// Shows the TCKN as first 3 + last 2 digits, the same shape the account page displays.
// Returns "" for values that are not an 11-digit TCKN, so a bad stored value never leaks in full.
export function maskIdentityNumber(value?: string): string {
  if (!value || value.length !== 11) return "";
  return `${value.slice(0, 3)}******${value.slice(-2)}`;
}

// Ownership is decided only by the account id stored at checkout, never by email or phone.
export function customerOwnsOrder(customer: Pick<CustomerUser, "id">, order: Pick<Order, "customerId">): boolean {
  return Boolean(customer.id && order.customerId && customer.id === order.customerId);
}

export const ORDER_FIELD_LIMITS = {
  customerName: 80,
  customerPhone: 20,
  shippingAddress: 300,
  shippingCity: 60,
  shippingDistrict: 60,
  shippingPostalCode: 10,
  billingContactName: 80,
  billingAddress: 300,
  billingCity: 60,
  billingDistrict: 60,
  notes: 500,
} as const;

export function findOverlongOrderField(
  fields: Partial<Record<keyof typeof ORDER_FIELD_LIMITS, unknown>>
): keyof typeof ORDER_FIELD_LIMITS | null {
  for (const key of Object.keys(ORDER_FIELD_LIMITS) as Array<keyof typeof ORDER_FIELD_LIMITS>) {
    const value = fields[key];
    if (typeof value === "string" && value.trim().length > ORDER_FIELD_LIMITS[key]) return key;
  }
  return null;
}
