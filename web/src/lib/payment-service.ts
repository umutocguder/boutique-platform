/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CartItem } from "../types/index.ts";
import { DEFAULT_STORE_PRODUCTS } from "./store-service.ts";

export interface VerifiedCartSummary {
  items: Array<{
    productId: string;
    title: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    imageUrl?: string;
  }>;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  isFreeShipping: boolean;
}

export const FREE_SHIPPING_THRESHOLD = 1000;
export const STANDARD_SHIPPING_FEE = 75;

/**
 * Validates a cart and strictly calculates totals from server products catalog.
 * Any client price tampering is completely overridden with genuine database/catalog prices.
 */
export function verifyCartPrices(
  cartItems: CartItem[],
  customProductsCatalog?: any[]
): { valid: boolean; summary?: VerifiedCartSummary; error?: string } {
  if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
    return { valid: false, error: "Cart is empty" };
  }

  const catalog = customProductsCatalog && customProductsCatalog.length > 0
    ? customProductsCatalog
    : DEFAULT_STORE_PRODUCTS;

  let computedSubtotal = 0;
  const verifiedItems: VerifiedCartSummary["items"] = [];

  for (const item of cartItems) {
    const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
    const matchedProduct = catalog.find((p) => p.id === item.productId);

    if (!matchedProduct) {
      return {
        valid: false,
        error: `Product with ID '${item.productId}' is no longer available in store catalog.`
      };
    }

    if (matchedProduct.inStock === false) {
      return {
        valid: false,
        error: `Product '${matchedProduct.title}' is currently out of stock.`
      };
    }

    // Always use actual product discountPrice if available, otherwise regular price
    const genuinePrice = matchedProduct.discountPrice && matchedProduct.discountPrice > 0
      ? matchedProduct.discountPrice
      : matchedProduct.price;

    const itemSubtotal = genuinePrice * qty;
    computedSubtotal += itemSubtotal;

    verifiedItems.push({
      productId: matchedProduct.id,
      title: matchedProduct.title,
      size: item.size || "Standart",
      color: item.color || "Standart",
      quantity: qty,
      unitPrice: genuinePrice,
      subtotal: itemSubtotal,
      imageUrl: matchedProduct.imageUrl || item.imageUrl
    });
  }

  const isFreeShipping = computedSubtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingFee = isFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const totalAmount = computedSubtotal + shippingFee;

  return {
    valid: true,
    summary: {
      items: verifiedItems,
      subtotal: computedSubtotal,
      shippingFee,
      totalAmount,
      isFreeShipping
    }
  };
}

/**
 * Creates PayTR token signature hash (HMAC-SHA256 Base64) for secure checkout.
 */
export async function createPaytrTokenHash(params: {
  merchantId: string;
  userIp: string;
  merchantOid: string;
  email: string;
  paymentAmount: number; // in kurus (TL * 100)
  userBasketBase64: string;
  noInstallment: number;
  maxInstallment: number;
  currency: string;
  testMode: number;
  merchantSalt: string;
  merchantKey: string;
}): Promise<string> {
  const hashStr = `${params.merchantId}${params.userIp}${params.merchantOid}${params.email}${params.paymentAmount}${params.userBasketBase64}${params.noInstallment}${params.maxInstallment}${params.currency}${params.testMode}${params.merchantSalt}`;

  const encoder = new TextEncoder();
  const keyData = encoder.encode(params.merchantKey);
  const msgData = encoder.encode(hashStr);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, msgData);
  return Buffer.from(signature).toString("base64");
}

/**
 * Verifies incoming PayTR post-callback webhook signature.
 */
export async function verifyPaytrCallbackHash(
  merchantOid: string,
  status: string,
  totalAmount: string,
  merchantSalt: string,
  merchantKey: string,
  receivedHash: string
): Promise<boolean> {
  const hashStr = `${merchantOid}${merchantSalt}${status}${totalAmount}`;
  const encoder = new TextEncoder();
  const keyData = encoder.encode(merchantKey);
  const msgData = encoder.encode(hashStr);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, msgData);
  const calculatedHash = Buffer.from(signature).toString("base64");

  const calcBuf = Buffer.from(calculatedHash, "utf8");
  const recvBuf = Buffer.from(String(receivedHash || ""), "utf8");
  if (calcBuf.length !== recvBuf.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < calcBuf.length; i++) {
    diff |= calcBuf[i] ^ recvBuf[i];
  }
  return diff === 0;
}
