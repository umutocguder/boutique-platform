/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Shared by the server price check and the client cart so both show the same shipping and totals.
export const FREE_SHIPPING_THRESHOLD = 1500;
export const STANDARD_SHIPPING_FEE = 125;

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
  forceFreeShipping = false,
  shippingFeeRate = STANDARD_SHIPPING_FEE
): OrderTotals {
  const discountedSubtotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const isFreeShipping = forceFreeShipping || discountedSubtotal >= freeShippingThreshold;
  const resolvedFee =
    Number.isFinite(shippingFeeRate) && shippingFeeRate >= 0
      ? Math.round(shippingFeeRate * 100) / 100
      : STANDARD_SHIPPING_FEE;
  const shippingFee = isFreeShipping ? 0 : resolvedFee;
  const totalAmount = Math.round((discountedSubtotal + shippingFee) * 100) / 100;
  return { discountedSubtotal, shippingFee, totalAmount, isFreeShipping };
}
