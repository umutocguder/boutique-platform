/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Shared by the server price check and the client cart so both show the same shipping and totals.
export const FREE_SHIPPING_THRESHOLD = 1000;
export const STANDARD_SHIPPING_FEE = 75;

export interface OrderTotals {
  discountedSubtotal: number;
  shippingFee: number;
  totalAmount: number;
  isFreeShipping: boolean;
}

export function calculateOrderTotals(
  subtotal: number,
  discountAmount = 0,
  freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
  forceFreeShipping = false
): OrderTotals {
  const discountedSubtotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const isFreeShipping = forceFreeShipping || discountedSubtotal >= freeShippingThreshold;
  const shippingFee = isFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const totalAmount = Math.round((discountedSubtotal + shippingFee) * 100) / 100;
  return { discountedSubtotal, shippingFee, totalAmount, isFreeShipping };
}
