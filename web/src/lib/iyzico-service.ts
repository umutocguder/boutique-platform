/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import type { VerifiedCartSummary } from "./payment-service.ts";

export interface IyzicoBuyerInput {
  id: string;
  name: string;
  surname: string;
  gsmNumber: string;
  email: string;
  identityNumber?: string;
  registrationAddress: string;
  ip: string;
  city: string;
  district?: string;
  country?: string;
}

export interface IyzicoAddressInput {
  contactName: string;
  city: string;
  country?: string;
  address: string;
  zipCode?: string;
}

export interface IyzicoInitializeParams {
  orderNumber: string;
  summary: VerifiedCartSummary;
  buyer: IyzicoBuyerInput;
  shippingAddress: IyzicoAddressInput;
  billingAddress: IyzicoAddressInput;
  callbackUrl: string;
  enabledInstallments?: number[];
}

export interface IyzicoInitializeResult {
  success: boolean;
  token?: string;
  checkoutFormContent?: string;
  paymentPageUrl?: string;
  error?: string;
  rawStatus?: string;
}

export interface IyzicoPaymentDetailResult {
  success: boolean;
  paymentStatus?: "SUCCESS" | "FAILURE" | "INIT_THREEDS";
  paymentId?: string;
  fraudStatus?: number;
  price?: number;
  paidPrice?: number;
  currency?: string;
  basketId?: string;
  errorMessage?: string;
}

export function isIyzicoConfigured(): boolean {
  const apiKey = process.env.IYZICO_API_KEY?.trim();
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim();
  return Boolean(apiKey && apiKey.length > 0 && secretKey && secretKey.length > 0);
}

export function getIyzicoBaseUrl(): string {
  const configured = process.env.IYZICO_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production"
    ? "https://api.iyzipay.com"
    : "https://sandbox-api.iyzipay.com";
}

/**
 * Generates iyzico IYZWSv2 HMAC-SHA256 Authorization Header.
 * PKI format: randomKey + uriPath + jsonBody
 */
export function generateIyzicoAuthHeader(
  apiKey: string,
  secretKey: string,
  uriPath: string,
  requestBody?: any
): string {
  const randomKey = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
  const jsonBody = requestBody && Object.keys(requestBody).length > 0
    ? JSON.stringify(requestBody)
    : "";

  const pkiString = `${randomKey}${uriPath}${jsonBody}`;
  const signature = crypto
    .createHmac("sha256", secretKey)
    .update(pkiString, "utf8")
    .digest("hex");

  const authParams = `apiKey:${apiKey}&randomKey:${randomKey}&signature:${signature}`;
  const base64Auth = Buffer.from(authParams, "utf8").toString("base64");
  return `IYZWSv2 ${base64Auth}`;
}

/**
 * Normalizes GSM number to international format: +905xxxxxxxxx
 */
export function normalizeGsmNumber(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("90") && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `+9${digits}`;
  }
  if (digits.length === 10) {
    return `+90${digits}`;
  }
  return `+90${digits.padEnd(10, "0").slice(0, 10)}`;
}

/**
 * Normalizes Turkish Identity Number (TCKN). If not provided, defaults to standard valid placeholder.
 */
export function normalizeIdentityNumber(tckn?: string): string {
  const clean = String(tckn || "").replace(/[^0-9]/g, "");
  if (clean.length === 11) {
    return clean;
  }
  return "11111111111";
}

/**
 * Initializes iyzico Responsive Checkout Form for e-commerce.
 */
export async function initializeIyzicoCheckoutForm(
  params: IyzicoInitializeParams
): Promise<IyzicoInitializeResult> {
  const apiKey = process.env.IYZICO_API_KEY?.trim();
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim();

  if (!apiKey || !secretKey) {
    return {
      success: false,
      error: "IYZICO_KEYS_NOT_CONFIGURED",
    };
  }

  const baseUrl = getIyzicoBaseUrl();
  const uriPath = "/payment/iyzipay/checkoutform/initialize/auth/ecom";

  // Build basket items
  const basketItems = params.summary.items.map((item) => ({
    id: item.productId,
    name: item.title,
    category1: "Giyim",
    category2: "Kadın Giyim",
    itemType: "PHYSICAL",
    price: item.unitPrice.toFixed(2),
  }));

  // If there is shipping fee, add shipping fee as physical service item to match total
  if (params.summary.shippingFee > 0) {
    basketItems.push({
      id: "shipping-fee",
      name: "Kargo ve Teslimat Bedeli",
      category1: "Kargo",
      category2: "Teslimat",
      itemType: "PHYSICAL",
      price: params.summary.shippingFee.toFixed(2),
    });
  }

  const payload = {
    locale: "tr",
    conversationId: params.orderNumber,
    price: params.summary.subtotal.toFixed(2),
    paidPrice: params.summary.totalAmount.toFixed(2),
    currency: "TRY",
    basketId: params.orderNumber,
    paymentGroup: "PRODUCT",
    callbackUrl: params.callbackUrl,
    enabledInstallments: params.enabledInstallments || [1, 2, 3, 6, 9, 12],
    buyer: {
      id: params.buyer.id,
      name: params.buyer.name || "Misafir",
      surname: params.buyer.surname || "Müşteri",
      gsmNumber: normalizeGsmNumber(params.buyer.gsmNumber),
      email: params.buyer.email,
      identityNumber: normalizeIdentityNumber(params.buyer.identityNumber),
      registrationAddress: params.buyer.registrationAddress,
      ip: params.buyer.ip || "127.0.0.1",
      city: params.buyer.city || "Konya",
      country: params.buyer.country || "Turkey",
    },
    shippingAddress: {
      contactName: params.shippingAddress.contactName,
      city: params.shippingAddress.city || "Konya",
      country: params.shippingAddress.country || "Turkey",
      address: params.shippingAddress.address,
      zipCode: params.shippingAddress.zipCode || "42000",
    },
    billingAddress: {
      contactName: params.billingAddress.contactName,
      city: params.billingAddress.city || "Konya",
      country: params.billingAddress.country || "Turkey",
      address: params.billingAddress.address,
      zipCode: params.billingAddress.zipCode || "42000",
    },
    basketItems,
  };

  const authHeader = generateIyzicoAuthHeader(apiKey, secretKey, uriPath, payload);

  const response = await fetch(`${baseUrl}${uriPath}`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (data.status === "success" && data.token) {
    return {
      success: true,
      token: data.token,
      checkoutFormContent: data.checkoutFormContent,
      paymentPageUrl: data.paymentPageUrl,
      rawStatus: data.status,
    };
  }

  return {
    success: false,
    error: data.errorMessage || data.errorGroup || "IYZICO_INITIALIZATION_FAILED",
    rawStatus: data.status,
  };
}

/**
 * Retrieves payment result from iyzico after callback.
 */
export async function retrieveIyzicoPaymentDetail(
  token: string
): Promise<IyzicoPaymentDetailResult> {
  const apiKey = process.env.IYZICO_API_KEY?.trim();
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim();

  if (!apiKey || !secretKey) {
    return {
      success: false,
      errorMessage: "IYZICO_KEYS_NOT_CONFIGURED",
    };
  }

  const baseUrl = getIyzicoBaseUrl();
  const uriPath = "/payment/iyzipay/checkoutform/auth/ecom/detail";
  const payload = {
    locale: "tr",
    token,
  };

  const authHeader = generateIyzicoAuthHeader(apiKey, secretKey, uriPath, payload);

  const response = await fetch(`${baseUrl}${uriPath}`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (data.status === "success" && data.paymentStatus === "SUCCESS") {
    return {
      success: true,
      paymentStatus: "SUCCESS",
      paymentId: data.paymentId,
      fraudStatus: data.fraudStatus,
      price: Number(data.price),
      paidPrice: Number(data.paidPrice),
      currency: data.currency,
      basketId: data.basketId,
    };
  }

  return {
    success: false,
    paymentStatus: data.paymentStatus || "FAILURE",
    errorMessage: data.errorMessage || "PAYMENT_NOT_APPROVED",
  };
}
