/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CartItem, CouponConfig } from "../types/index.ts";
import { getEnv } from "./runtime-env.ts";
import { getProductSizesForColor, getProductSizeStock } from "./store-service.ts";
import type { StoreProduct } from "./store-service.ts";
import { calculateOrderTotals, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from "./cart-pricing.ts";

export { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from "./cart-pricing.ts";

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

// Redemptions already paid or refunded with the same coupon code (see countCouponRedemptions).
export interface CouponUsage {
  total: number;
  forCustomer: number;
}

export interface VerifyCartOptions {
  couponCode?: string;
  coupons?: CouponConfig[];
  hasPreviousOrders?: boolean;
  couponUsage?: CouponUsage;
  freeShippingThreshold?: number;
  shippingFee?: number;
}

const MAX_CART_QUANTITY = 20;
const COUPON_REJECTED_MESSAGE = "Kupon kodu geçersiz veya kullanılamıyor.";

export interface PaytrConfig {
  merchantId: string;
  merchantKey: string;
  merchantSalt: string;
  testMode: number;
}

// Minutes the PayTR iframe session stays open. Stock holds must outlive it (see CHECKOUT_HOLD_TTL_MS).
export const PAYTR_TIMEOUT_LIMIT_MINUTES = 30;

/**
 * Checks whether live/sandbox PayTR Virtual POS credentials are configured.
 */
export function isPaytrConfigured(): boolean {
  const merchantId = getEnv("PAYTR_MERCHANT_ID");
  const merchantKey = getEnv("PAYTR_MERCHANT_KEY");
  const merchantSalt = getEnv("PAYTR_MERCHANT_SALT");
  return Boolean(merchantId && merchantKey && merchantSalt);
}

/**
 * Returns active PayTR configuration from environment variables.
 */
export function getPaytrConfig(): PaytrConfig {
  return {
    merchantId: getEnv("PAYTR_MERCHANT_ID") || "",
    merchantKey: getEnv("PAYTR_MERCHANT_KEY") || "",
    merchantSalt: getEnv("PAYTR_MERCHANT_SALT") || "",
    testMode: getEnv("PAYTR_TEST_MODE") === "1" ? 1 : 0,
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

// Admin save check for coupon limits, type, value, code uniqueness, and thresholds. Returns the first problem or null.
export function findInvalidCouponSettings(coupons: unknown): string | null {
  if (!Array.isArray(coupons)) return null;
  const seenCodes = new Set<string>();
  for (const coupon of coupons) {
    if (!coupon || typeof coupon !== "object") return "Geçersiz kupon kaydı.";
    const c = coupon as Partial<CouponConfig>;
    const code = String(c.code || "").trim();
    if (!code || code.length > 50) {
      return "Kupon kodu boş bırakılamaz ve en fazla 50 karakter olabilir.";
    }
    const normalizedCode = code.toUpperCase();
    if (seenCodes.has(normalizedCode)) {
      return `${code}: aynı kupon kodu birden fazla kez tanımlanamaz.`;
    }
    seenCodes.add(normalizedCode);

    if (c.type !== "percent" && c.type !== "fixed") {
      return `${code}: kupon tipi 'percent' veya 'fixed' olmalıdır.`;
    }
    if (typeof c.value !== "number" || !Number.isFinite(c.value) || c.value <= 0) {
      return `${code}: indirim değeri 0'dan büyük geçerli bir sayı olmalıdır.`;
    }
    if (c.type === "percent" && c.value > 100) {
      return `${code}: yüzdelik indirim %100'den büyük olamaz.`;
    }
    if (c.minOrderAmount !== undefined && c.minOrderAmount !== null && (c.minOrderAmount as unknown) !== "") {
      if (typeof c.minOrderAmount !== "number" || !Number.isFinite(c.minOrderAmount) || c.minOrderAmount < 0) {
        return `${code}: minimum sepet tutarı 0 veya daha büyük bir sayı olmalıdır.`;
      }
    }

    for (const [field, label] of [
      ["maxUses", "Toplam kullanım limiti"],
      ["perCustomer", "Kişi başı kullanım limiti"],
    ] as const) {
      const limit = c[field];
      if (limit === undefined || limit === null || (limit as unknown) === "") continue;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1) {
        return `${code}: ${label} boş bırakılabilir ya da 1 veya daha büyük bir tam sayı olmalıdır.`;
      }
    }
    if (c.expiresAt && Number.isNaN(Date.parse(c.expiresAt))) {
      return `${code}: son kullanma tarihi geçersiz.`;
    }
  }
  return null;
}

export function validateAndApplyCoupon(
  subtotal: number,
  couponCode?: string,
  coupons?: CouponConfig[],
  hasPreviousOrders = false,
  usage: CouponUsage = { total: 0, forCustomer: 0 }
): CouponApplicationResult {
  const code = String(couponCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: true, discountAmount: 0 };
  }

  const catalog = Array.isArray(coupons) ? coupons : [];
  const matched = catalog.find((c) => c && c.code.trim().toUpperCase() === code);
  // Unknown, inactive, expired, first-order-only and used-up codes share one message, so the reply
  // never shows whether a code exists or whether this customer has ordered before.
  if (!matched || !matched.active) {
    return { valid: false, discountAmount: 0, error: COUPON_REJECTED_MESSAGE };
  }

  if (matched.expiresAt) {
    const expiryMs = new Date(matched.expiresAt).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) {
      return { valid: false, discountAmount: 0, error: COUPON_REJECTED_MESSAGE };
    }
  }

  if (matched.firstOrderOnly && hasPreviousOrders) {
    return { valid: false, discountAmount: 0, error: COUPON_REJECTED_MESSAGE };
  }

  if (matched.maxUses && usage.total >= matched.maxUses) {
    return { valid: false, discountAmount: 0, error: COUPON_REJECTED_MESSAGE };
  }

  if (matched.perCustomer && usage.forCustomer >= matched.perCustomer) {
    return { valid: false, discountAmount: 0, error: COUPON_REJECTED_MESSAGE };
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
    const itemEntries = summary.items.map((item) => {
      // Integer floor ensures assigned kurus never exceeds targetProductKurus (remainder stays >= 0).
      const scaledUnitKurus = Math.max(0, Math.floor((Math.round(item.unitPrice * 100) * targetProductKurus) / subtotalKurus));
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
  liveCatalog: StoreProduct[],
  options?: VerifyCartOptions
): { valid: boolean; summary?: VerifiedCartSummary; error?: string } {
  if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
    return { valid: false, error: "Sepetiniz boş." };
  }
  if (cartItems.length > 50) {
    return { valid: false, error: "Tek seferde en fazla 50 farklı ürün satırı sipariş edilebilir." };
  }

  // Only the live catalog prices a cart. Seed products are never used here, so a deleted product is rejected.
  const catalog = Array.isArray(liveCatalog) ? liveCatalog : [];
  if (catalog.length === 0) {
    return { valid: false, error: "Ürün kataloğu kullanılamıyor." };
  }

  let computedSubtotal = 0;
  let allItemsFreeShipping = true;
  const verifiedItems: VerifiedCartSummary["items"] = [];
  // Quantities are summed per product/size/colour, so two lines for the same variant cannot each pass the check.
  const requestedByVariant = new Map<string, number>();

  for (const item of cartItems) {
    const rawQty = Number(item.quantity);
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > MAX_CART_QUANTITY) {
      return {
        valid: false,
        error: `Ürün adedi 1 ile ${MAX_CART_QUANTITY} arasında olmalıdır.`
      };
    }
    const qty = rawQty;
    // Matched by id only: a title match could price a removed product at a live product's price.
    const matchedProduct = catalog.find((p) => p.id === item.productId);

    if (!matchedProduct) {
      return {
        valid: false,
        error: `'${item.title || item.productId}' ürünü artık mağaza kataloğunda mevcut değil.`
      };
    }

    if (matchedProduct.inStock === false) {
      return {
        valid: false,
        error: `'${matchedProduct.title}' ürünü şu anda stokta tükendi.`
      };
    }

    const size = String(item.size || "Standart").trim() || "Standart";
    const color = String(item.color || "Standart").trim() || "Standart";
    const declaredColors = new Set(
      [
        ...(matchedProduct.colors || []),
        ...(matchedProduct.colorVariants || []).map((v) => v.color),
      ]
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean)
    );
    if (declaredColors.size > 0 && !declaredColors.has(color.toLowerCase())) {
      return {
        valid: false,
        error: `'${matchedProduct.title}' için '${color}' geçerli bir renk seçeneği değildir.`
      };
    }
    const allowedSizes = getProductSizesForColor(matchedProduct, color)
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowedSizes.length > 0 && !allowedSizes.includes(size)) {
      return {
        valid: false,
        error: `'${matchedProduct.title}' (${color}) için '${size}' geçerli bir beden değildir.`
      };
    }
    const availableStock = getProductSizeStock(matchedProduct, size, color);
    const tracksStock =
      Object.keys(matchedProduct.sizeStocks || {}).length > 0 ||
      Boolean(matchedProduct.colorVariants?.some((v) => Object.keys(v.sizeStocks || {}).length > 0));
    // A product that tracks stock but has no entry for this size/colour is not sellable in it.
    if (tracksStock && typeof availableStock !== "number") {
      return {
        valid: false,
        error: `'${matchedProduct.title}' (${color} / ${size}) bu beden ve renk için stokta tanımlı değildir.`
      };
    }
    if (typeof availableStock === "number") {
      const variantKey = `${matchedProduct.id}|${color.trim().toLowerCase()}|${size.trim()}`;
      const requestedTotal = (requestedByVariant.get(variantKey) || 0) + qty;
      requestedByVariant.set(variantKey, requestedTotal);
      if (availableStock <= 0) {
        return {
          valid: false,
          error: `'${matchedProduct.title}' (${color} / ${size}) stoğu tükenmiştir.`
        };
      }
      if (requestedTotal > availableStock) {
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

    // A negative or non-finite catalog price would reduce the total of the whole cart, so it is refused.
    if (!Number.isFinite(genuinePrice) || genuinePrice < 0) {
      return { valid: false, error: `'${matchedProduct.title}' fiyatı geçersiz.` };
    }

    allItemsFreeShipping = allItemsFreeShipping && Boolean(matchedProduct.freeShipping);

    const unitPrice = Math.round(genuinePrice * 100) / 100;
    const itemSubtotal = Math.round(unitPrice * qty * 100) / 100;
    computedSubtotal = Math.round((computedSubtotal + itemSubtotal) * 100) / 100;

    verifiedItems.push({
      productId: matchedProduct.id,
      title: matchedProduct.title,
      size,
      color,
      quantity: qty,
      unitPrice,
      subtotal: itemSubtotal,
      imageUrl: matchedProduct.imageUrl || matchedProduct.images?.[0]
    });
  }

  const couponResult = validateAndApplyCoupon(
    computedSubtotal,
    options?.couponCode,
    options?.coupons,
    Boolean(options?.hasPreviousOrders),
    options?.couponUsage
  );
  if (!couponResult.valid) {
    return {
      valid: false,
      error: couponResult.error || "Kupon kodu geçersiz.",
    };
  }

  const discountAmount = couponResult.discountAmount;
  const totals = calculateOrderTotals(
    computedSubtotal,
    discountAmount,
    options?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD,
    verifiedItems.length > 0 && allItemsFreeShipping,
    options?.shippingFee ?? STANDARD_SHIPPING_FEE
  );

  return {
    valid: true,
    summary: {
      items: verifiedItems,
      subtotal: computedSubtotal,
      discountAmount,
      discountedSubtotal: totals.discountedSubtotal,
      ...(couponResult.couponCode ? { couponCode: couponResult.couponCode } : {}),
      shippingFee: totals.shippingFee,
      totalAmount: totals.totalAmount,
      isFreeShipping: totals.isFreeShipping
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
  const customerPhone = String(req.customerPhone || "").trim().slice(0, 20);
  const customerAddress = String(req.customerAddress || "").trim().slice(0, 400);
  // No placeholder contact details: PayTR and its fraud checks get only what the customer gave.
  if (!email || !customerPhone || !customerAddress) {
    return {
      success: false,
      error: "Ödeme için e-posta, telefon ve adres bilgisi zorunludur.",
      merchantOid,
    };
  }

  // PayTR needs the buyer's public IP. A private or local address (dev, proxy) uses PAYTR_FALLBACK_USER_IP
  // when it is set; otherwise the payment fails instead of sending a made-up address.
  const rawIp = String(req.userIp || "").trim();
  const userIp = (isPublicIpAddress(rawIp) ? rawIp : String(getEnv("PAYTR_FALLBACK_USER_IP") || "").trim()).slice(0, 39);
  if (!userIp) {
    return {
      success: false,
      error: "Müşteri IP adresi doğrulanamadı.",
      merchantOid,
    };
  }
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
      user_address: customerAddress,
      user_phone: customerPhone,
      merchant_ok_url: req.merchantOkUrl,
      merchant_fail_url: req.merchantFailUrl,
      timeout_limit: String(PAYTR_TIMEOUT_LIMIT_MINUTES),
      currency,
      test_mode: String(testModeVal),
      lang: "tr",
      iframe_v2: "1",
      iframe_v2_dark: "0",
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
    const data = await attemptGetToken(config.testMode);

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
  // True when the request may have reached PayTR without a usable answer, so the refund may or may not have happened.
  unknownOutcome?: boolean;
  rawResponse?: any;
}

// A refund is a finite amount of at least 0.01 TL with at most two decimals.
export function isValidRefundAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount >= 0.01 && Math.round(amount * 100) / 100 === amount;
}

// Absent means "refund what remains"; any other value must be a valid amount that does not exceed the remainder.
export function parseRequestedRefundAmount(
  raw: unknown,
  remainingRefundable: number
): { amount: number } | { error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { amount: remainingRefundable };
  }
  const amount =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d+(\.\d{1,2})?$/.test(raw.trim())
        ? Number(raw.trim())
        : Number.NaN;
  if (!isValidRefundAmount(amount)) {
    return { error: "İade tutarı en az 0.01 TL, en fazla iki ondalıklı bir sayı olmalıdır." };
  }
  if (amount > remainingRefundable) {
    return {
      error: `Talep edilen iade tutarı (${amount} ₺), kalan iade edilebilir tutardan (${remainingRefundable} ₺) fazla olamaz.`,
    };
  }
  return { amount };
}

// Only publicly routable addresses are sent to PayTR; private, loopback, link-local and unique-local ranges are not.
export function isPublicIpAddress(ip: string): boolean {
  let value = String(ip || "").trim().toLowerCase();
  if (value.startsWith("::ffff:")) value = value.slice(7);
  const v4 = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const octets = v4.slice(1).map(Number);
    if (octets.some((n) => n > 255)) return false;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    return true;
  }
  if (value.includes(":")) {
    if (value === "::" || value === "::1") return false;
    if (/^f[cd]/.test(value)) return false;
    if (/^fe[89ab]/.test(value)) return false;
    return true;
  }
  return false;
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
  // The amount sent is exactly the amount recorded; a value that would need rounding is rejected, not adjusted.
  const returnAmountNum = Number(req.returnAmount);
  if (!isValidRefundAmount(returnAmountNum)) {
    return { success: false, error: "Geçersiz iade tutarı.", merchantOid };
  }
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
      unknownOutcome: true,
    };
  }
}

