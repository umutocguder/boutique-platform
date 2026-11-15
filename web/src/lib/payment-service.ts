/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CartItem, CouponConfig } from "../types/index.ts";
import { DEFAULT_STORE_PRODUCTS, getProductSizeStock } from "./store-service.ts";
import type { StoreProduct } from "./store-service.ts";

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
  discountAmount: number;
  discountedSubtotal: number;
  couponCode?: string;
  shippingFee: number;
  totalAmount: number;
  isFreeShipping: boolean;
}

export interface CouponApplicationResult {
  valid: boolean;
  discountAmount: number;
  couponCode?: string;
  description?: string;
  error?: string;
}

export interface VerifyCartOptions {
  couponCode?: string;
  coupons?: CouponConfig[];
  hasPreviousOrders?: boolean;
  freeShippingThreshold?: number;
}

export const FREE_SHIPPING_THRESHOLD = 1000;
export const STANDARD_SHIPPING_FEE = 75;

export interface PaytrConfig {
  merchantId: string;
  merchantKey: string;
  merchantSalt: string;
  testMode: number;
}

/**
 * Checks whether live/sandbox PayTR Virtual POS credentials are configured.
 */
export function isPaytrConfigured(): boolean {
  const merchantId = process.env.PAYTR_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();
  return Boolean(merchantId && merchantKey && merchantSalt);
}

/**
 * Returns active PayTR configuration from environment variables.
 */
export function getPaytrConfig(): PaytrConfig {
  return {
    merchantId: (process.env.PAYTR_MERCHANT_ID || "").trim(),
    merchantKey: (process.env.PAYTR_MERCHANT_KEY || "").trim(),
    merchantSalt: (process.env.PAYTR_MERCHANT_SALT || "").trim(),
    testMode: process.env.PAYTR_TEST_MODE === "1" ? 1 : 0,
  };
}

/**
 * PayTR requires strictly alphanumeric merchant_oid (max 64 chars, no special characters like '-').
 */
export function formatPaytrMerchantOid(orderNumber: string): string {
  const cleaned = String(orderNumber || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 64);
  return cleaned || `MB${Date.now()}`;
}

/**
 * PayTR requires ASCII-compliant email addresses (no Turkish characters, max 100 chars).
 */
export function sanitizePaytrEmail(email: string): string {
  const map: Record<string, string> = {
    ç: "c",
    Ç: "C",
    ğ: "g",
    Ğ: "G",
    ı: "i",
    İ: "I",
    ö: "o",
    Ö: "O",
    ş: "s",
    Ş: "S",
    ü: "u",
    Ü: "U",
  };
  return String(email || "")
    .trim()
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => map[ch] || ch)
    .slice(0, 100);
}

function bytesToBase64(bytes: Uint8Array | ArrayBuffer): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.byteLength; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

export function validateAndApplyCoupon(
  subtotal: number,
  couponCode?: string,
  coupons?: CouponConfig[],
  hasPreviousOrders = false
): CouponApplicationResult {
  const code = String(couponCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: true, discountAmount: 0 };
  }

  const catalog = Array.isArray(coupons) ? coupons : [];
  const matched = catalog.find((c) => c && c.code.trim().toUpperCase() === code);
  if (!matched || !matched.active) {
    return {
      valid: false,
      discountAmount: 0,
      error: "Geçersiz veya aktif olmayan kupon kodu.",
    };
  }

  if (matched.expiresAt) {
    const expiryMs = new Date(matched.expiresAt).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) {
      return {
        valid: false,
        discountAmount: 0,
        error: "Bu kupon kodunun kullanım süresi dolmuştur.",
      };
    }
  }

  if (matched.firstOrderOnly && hasPreviousOrders) {
    return {
      valid: false,
      discountAmount: 0,
      error: "Bu kupon yalnızca ilk siparişinizde geçerlidir.",
    };
  }

  if (matched.minOrderAmount && subtotal < matched.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Bu kupon en az ${matched.minOrderAmount} TL tutarındaki sepetlerde geçerlidir.`,
    };
  }

  const rawDiscount =
    matched.type === "percent"
      ? (subtotal * Math.min(100, Math.max(0, Number(matched.value) || 0))) / 100
      : Math.max(0, Number(matched.value) || 0);
  const discountAmount = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);

  return {
    valid: true,
    discountAmount,
    couponCode: matched.code.trim().toUpperCase(),
    description: matched.description,
  };
}

/**
 * Encodes verified cart items and shipping fee into PayTR's required Base64 JSON array format:
 * [[itemName, unitPriceStr, quantity], ...]
 */
export function buildPaytrBasketBase64(summary: VerifiedCartSummary): string {
  const basketRows: Array<[string, string, number]> = [];
  const hasDiscount = Number(summary.discountAmount) > 0 && summary.items.length > 0;

  if (!hasDiscount) {
    for (const item of summary.items) {
      basketRows.push([
        `${item.title} (${item.size}/${item.color})`.slice(0, 100),
        item.unitPrice.toFixed(2),
        item.quantity,
      ]);
    }
  } else {
    const subtotalKurus = Math.max(1, Math.round(summary.subtotal * 100));
    const targetProductKurus = Math.max(
      0,
      Math.round((summary.discountedSubtotal ?? summary.subtotal - summary.discountAmount) * 100)
    );
    const ratio = targetProductKurus / subtotalKurus;
    const itemEntries = summary.items.map((item) => {
      const scaledUnitKurus = Math.max(0, Math.floor(Math.round(item.unitPrice * 100) * ratio));
      return {
        label: `${item.title} (${item.size}/${item.color})`.slice(0, 100),
        unitKurus: scaledUnitKurus,
        quantity: item.quantity,
      };
    });

    const assignedKurus = itemEntries.reduce((sum, entry) => sum + entry.unitKurus * entry.quantity, 0);
    let remainder = targetProductKurus - assignedKurus;

    for (let i = 0; i < itemEntries.length; i += 1) {
      const entry = itemEntries[i];
      if (remainder !== 0 && i === 0) {
        if (entry.quantity === 1) {
          basketRows.push([
            entry.label,
            (Math.max(0, entry.unitKurus + remainder) / 100).toFixed(2),
            1,
          ]);
        } else {
          basketRows.push([entry.label, (entry.unitKurus / 100).toFixed(2), entry.quantity - 1]);
          basketRows.push([
            entry.label,
            (Math.max(0, entry.unitKurus + remainder) / 100).toFixed(2),
            1,
          ]);
        }
        remainder = 0;
      } else {
        basketRows.push([entry.label, (entry.unitKurus / 100).toFixed(2), entry.quantity]);
      }
    }
  }

  if (summary.shippingFee > 0) {
    basketRows.push([
      "Standart Kargo Ücreti",
      summary.shippingFee.toFixed(2),
      1,
    ]);
  }

  return bytesToBase64(new TextEncoder().encode(JSON.stringify(basketRows)));
}

/**
 * Validates a cart and strictly calculates totals from server products catalog.
 * Any client price tampering is completely overridden with genuine database/catalog prices.
 */
export function verifyCartPrices(
  cartItems: CartItem[],
  customProductsCatalog?: StoreProduct[],
  options?: VerifyCartOptions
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
    const matchedProduct =
      catalog.find((p) => p.id === item.productId || p.title === item.title) ||
      DEFAULT_STORE_PRODUCTS.find((p) => p.id === item.productId || p.title === item.title);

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

    const size = item.size || "Standart";
    const color = item.color || "Standart";
    const availableStock = getProductSizeStock(matchedProduct, size, color);
    if (typeof availableStock === "number") {
      if (availableStock <= 0) {
        return {
          valid: false,
          error: `'${matchedProduct.title}' (${color} / ${size}) stoğu tükenmiştir.`
        };
      }
      if (qty > availableStock) {
        return {
          valid: false,
          error: `'${matchedProduct.title}' (${color} / ${size}) için en fazla ${availableStock} adet stok mevcuttur.`
        };
      }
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
      size,
      color,
      quantity: qty,
      unitPrice: genuinePrice,
      subtotal: itemSubtotal,
      imageUrl: matchedProduct.imageUrl || item.imageUrl
    });
  }

  const couponResult = validateAndApplyCoupon(
    computedSubtotal,
    options?.couponCode,
    options?.coupons,
    Boolean(options?.hasPreviousOrders)
  );
  if (!couponResult.valid) {
    return {
      valid: false,
      error: couponResult.error || "Kupon kodu geçersiz.",
    };
  }

  const discountAmount = couponResult.discountAmount;
  const discountedSubtotal = Math.max(
    0,
    Math.round((computedSubtotal - discountAmount) * 100) / 100
  );
  const threshold = options?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const isFreeShipping = discountedSubtotal >= threshold;
  const shippingFee = isFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const totalAmount = Math.round((discountedSubtotal + shippingFee) * 100) / 100;

  return {
    valid: true,
    summary: {
      items: verifiedItems,
      subtotal: computedSubtotal,
      discountAmount,
      discountedSubtotal,
      ...(couponResult.couponCode ? { couponCode: couponResult.couponCode } : {}),
      shippingFee,
      totalAmount,
      isFreeShipping
    }
  };
}

/**
 * Creates PayTR token signature hash (HMAC-SHA256 Base64) for secure checkout.
 * Formula: base64(hmac_sha256(merchant_id + user_ip + merchant_oid + email + payment_amount + user_basket + no_installment + max_installment + currency + test_mode + merchant_salt, merchant_key))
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
  return bytesToBase64(signature);
}

/**
 * Verifies incoming PayTR Step 2 Bildirim URL (post-callback webhook) signature.
 * Formula: base64(hmac_sha256(merchant_oid + merchant_salt + status + total_amount, merchant_key))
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
  const calculatedHash = bytesToBase64(signature);

  const calcBuf = encoder.encode(calculatedHash);
  const recvBuf = encoder.encode(String(receivedHash || ""));
  if (calcBuf.length !== recvBuf.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < calcBuf.length; i++) {
    diff |= calcBuf[i] ^ recvBuf[i];
  }
  return diff === 0;
}

export interface PaytrIframeTokenRequest {
  orderNumber: string;
  userIp: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  summary: VerifiedCartSummary;
  merchantOkUrl: string;
  merchantFailUrl: string;
  noInstallment?: number;
  maxInstallment?: number;
  currency?: "TL" | "EUR" | "USD" | "GBP" | "RUB";
}

export interface PaytrIframeTokenResult {
  success: boolean;
  token?: string;
  iframeUrl?: string;
  merchantOid?: string;
  error?: string;
}

/**
 * Calls PayTR's official iFrame API Step 1 endpoint (https://www.paytr.com/odeme/api/get-token)
 * and returns the one-time iFrame token for embedding `https://www.paytr.com/odeme/guvenli/{token}`.
 */
export async function requestPaytrIframeToken(
  req: PaytrIframeTokenRequest
): Promise<PaytrIframeTokenResult> {
  const config = getPaytrConfig();
  if (!config.merchantId || !config.merchantKey || !config.merchantSalt) {
    return {
      success: false,
      error: "PayTR API credentials are not configured.",
    };
  }

  const merchantOid = formatPaytrMerchantOid(req.orderNumber);
  const email = sanitizePaytrEmail(req.customerEmail);
  const rawIp = String(req.userIp || "").trim();
  const isPrivateOrLocalIp =
    !rawIp ||
    rawIp === "127.0.0.1" ||
    rawIp === "::1" ||
    rawIp.startsWith("192.168.") ||
    rawIp.startsWith("10.") ||
    rawIp.startsWith("172.");
  const userIp = (isPrivateOrLocalIp ? "78.180.0.1" : rawIp).slice(0, 39);
  const paymentAmount = Math.round(req.summary.totalAmount * 100);
  const userBasketBase64 = buildPaytrBasketBase64(req.summary);
  const noInstallment = req.noInstallment ?? 0;
  const maxInstallment = req.maxInstallment ?? 12;
  const currency = req.currency || "TL";

  const attemptGetToken = async (
    testModeVal: number
  ): Promise<{ status?: string; token?: string; reason?: string }> => {
    const paytrToken = await createPaytrTokenHash({
      merchantId: config.merchantId,
      userIp,
      merchantOid,
      email,
      paymentAmount,
      userBasketBase64,
      noInstallment,
      maxInstallment,
      currency,
      testMode: testModeVal,
      merchantSalt: config.merchantSalt,
      merchantKey: config.merchantKey,
    });

    const formData = new URLSearchParams({
      merchant_id: config.merchantId,
      user_ip: userIp,
      merchant_oid: merchantOid,
      email,
      payment_amount: String(paymentAmount),
      paytr_token: paytrToken,
      user_basket: userBasketBase64,
      debug_on: "1",
      no_installment: String(noInstallment),
      max_installment: String(maxInstallment),
      user_name: String(req.customerName || "Musteri").trim().slice(0, 60),
      user_address: String(req.customerAddress || "Turkiye").trim().slice(0, 400),
      user_phone: String(req.customerPhone || "05000000000").trim().slice(0, 20),
      merchant_ok_url: req.merchantOkUrl,
      merchant_fail_url: req.merchantFailUrl,
      timeout_limit: "30",
      currency,
      test_mode: String(testModeVal),
      lang: "tr",
    });

    const response = await fetch("https://www.paytr.com/odeme/api/get-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    return (await response.json()) as {
      status?: string;
      token?: string;
      reason?: string;
    };
  };

  try {
    let data = await attemptGetToken(config.testMode);

    if (data.status !== "success" && !data.token) {
      // Automatically retry with opposite test_mode so Test Mode <-> Live Mode transition is seamless
      const fallbackTestMode = config.testMode === 1 ? 0 : 1;
      const retryData = await attemptGetToken(fallbackTestMode);
      if (retryData.status === "success" && retryData.token) {
        data = retryData;
      }
    }

    if (data.status === "success" && data.token) {
      return {
        success: true,
        token: data.token,
        iframeUrl: `https://www.paytr.com/odeme/guvenli/${data.token}`,
        merchantOid,
      };
    }

    return {
      success: false,
      error: data.reason || "PayTR token generation failed.",
      merchantOid,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "PayTR service connection error.",
      merchantOid,
    };
  }
}

export interface PaytrRefundRequest {
  merchantOid: string;
  returnAmount: number;
  referenceNo?: string;
}

export interface PaytrRefundResult {
  success: boolean;
  merchantOid?: string;
  returnAmount?: number;
  referenceNo?: string;
  errNo?: string;
  error?: string;
  rawResponse?: any;
}

/**
 * Creates PayTR Refund API signature hash (HMAC-SHA256 Base64).
 * Formula: base64(hmac_sha256(merchant_id + merchant_oid + return_amount + merchant_salt, merchant_key))
 */
export async function createPaytrRefundTokenHash(params: {
  merchantId: string;
  merchantOid: string;
  returnAmount: string;
  merchantSalt: string;
  merchantKey: string;
}): Promise<string> {
  const hashStr = `${params.merchantId}${params.merchantOid}${params.returnAmount}${params.merchantSalt}`;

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
  return bytesToBase64(signature);
}

/**
 * Executes a refund (full or partial) via PayTR Refund API (https://www.paytr.com/odeme/iade).
 */
export async function requestPaytrRefund(
  req: PaytrRefundRequest
): Promise<PaytrRefundResult> {
  const config = getPaytrConfig();
  if (!config.merchantId || !config.merchantKey || !config.merchantSalt) {
    return {
      success: false,
      error: "PayTR API credentials are not configured.",
    };
  }

  const merchantOid = formatPaytrMerchantOid(req.merchantOid);
  const returnAmountNum = Math.max(0.01, Number(req.returnAmount) || 0);
  const returnAmountStr = returnAmountNum.toFixed(2);

  try {
    const paytrToken = await createPaytrRefundTokenHash({
      merchantId: config.merchantId,
      merchantOid,
      returnAmount: returnAmountStr,
      merchantSalt: config.merchantSalt,
      merchantKey: config.merchantKey,
    });

    const formData = new URLSearchParams({
      merchant_id: config.merchantId,
      merchant_oid: merchantOid,
      return_amount: returnAmountStr,
      paytr_token: paytrToken,
    });

    if (req.referenceNo) {
      formData.append("reference_no", req.referenceNo);
    }

    const response = await fetch("https://www.paytr.com/odeme/iade", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    const data = (await response.json()) as {
      status?: string;
      return_amount?: string | number;
      merchant_oid?: string;
      reference_no?: string;
      err_no?: string;
      err_msg?: string;
    };

    if (data.status === "success") {
      return {
        success: true,
        merchantOid,
        returnAmount: returnAmountNum,
        referenceNo: data.reference_no || req.referenceNo,
        rawResponse: data,
      };
    }

    return {
      success: false,
      errNo: data.err_no,
      error: data.err_msg || "PayTR iade isteği reddedildi.",
      merchantOid,
      returnAmount: returnAmountNum,
      rawResponse: data,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "PayTR iade servisi bağlantı hatası.",
      merchantOid,
      returnAmount: returnAmountNum,
    };
  }
}

