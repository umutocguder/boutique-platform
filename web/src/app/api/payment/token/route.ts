/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEnv, isProductionEnvironment } from "@/lib/runtime-env";
import {
  buildPaytrBasketBase64,
  formatPaytrMerchantOid,
  isPaytrConfigured,
  requestPaytrIframeToken,
  verifyCartPrices,
} from "@/lib/payment-service";
import {
  hasCustomerPreviousPaidOrders,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
} from "@/lib/order-store";
import {
  getAuthService,
  getRequestIp,
  getSessionTokenFromRequest,
} from "@/lib/auth/runtime";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      items,
      email,
      orderNumber,
      fullName,
      phone,
      address,
      city,
      district,
      couponCode,
    } = body;

    let resolvedEmail = typeof email === "string" && email.includes("@") ? email.trim() : "";
    if (!resolvedEmail) {
      try {
        const token = getSessionTokenFromRequest(request);
        if (token) {
          const meResult = await getAuthService().me(token);
          const customer = meResult.body?.customer as { email?: string } | undefined;
          if (customer?.email) {
            resolvedEmail = customer.email.trim();
          }
        }
      } catch {}
    }

    const [catalog, settings, hasPreviousOrders] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadCurrentSettings(),
      hasCustomerPreviousPaidOrders(resolvedEmail, phone, orderNumber),
    ]);

    const validation = verifyCartPrices(items, catalog, {
      couponCode: typeof couponCode === "string" ? couponCode : undefined,
      coupons: settings.coupons,
      hasPreviousOrders,
      freeShippingThreshold: settings.freeShippingThreshold,
    });
    if (!validation.valid || !validation.summary) {
      return NextResponse.json(
        { success: false, error: validation.error || "Sepet doğrulanamadı." },
        { status: 400 }
      );
    }

    const fallbackOrderSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const displayOrderNumber = String(orderNumber || `MB-2026-${fallbackOrderSuffix}`).trim();
    const safeMerchantOid = formatPaytrMerchantOid(displayOrderNumber);
    const userIp = getRequestIp(request);
    const customerEmail = resolvedEmail || "musteri@missbetyy.com";

    const paymentAmountKurus = Math.round(validation.summary.totalAmount * 100);
    const userBasketBase64 = buildPaytrBasketBase64(validation.summary);

    // 1. LIVE / SANDBOX PAYTR IFRAME API (Step 1: get-token)
    if (isPaytrConfigured()) {
      const baseUrl = (getEnv("NEXT_PUBLIC_SITE_URL") || "https://missbetyy.com").replace(/\/+$/, "");
      const merchantOkUrl = `${baseUrl}/checkout?orderNumber=${encodeURIComponent(displayOrderNumber)}&paymentStatus=paid`;
      const merchantFailUrl = `${baseUrl}/checkout?orderNumber=${encodeURIComponent(displayOrderNumber)}&paymentStatus=failed`;

      const fullAddress = [address, district, city].filter(Boolean).join(", ") || "Karatay, Konya";

      const paytrResult = await requestPaytrIframeToken({
        orderNumber: displayOrderNumber,
        userIp,
        customerName: fullName || "Misafir Müşteri",
        customerEmail,
        customerPhone: phone || "05320532085",
        customerAddress: fullAddress,
        summary: validation.summary,
        merchantOkUrl,
        merchantFailUrl,
        noInstallment: 0,
        maxInstallment: 12,
        currency: "TL",
      });

      if (paytrResult.success && paytrResult.token) {
        return NextResponse.json({
          success: true,
          mode: "paytr_iframe",
          token: paytrResult.token,
          iframeUrl: paytrResult.iframeUrl,
          merchantOid: paytrResult.merchantOid || safeMerchantOid,
          paymentAmountKurus,
          totalAmount: validation.summary.totalAmount,
          userBasketBase64,
        });
      }

      return NextResponse.json(
        {
          success: false,
          error: `PayTR ödeme oturumu başlatılamadı: ${paytrResult.error || "Bilinmeyen hata"}`,
        },
        { status: 502 }
      );
    }

    // 2. PRE-CREDENTIALS FALLBACK: Strict fail-closed in production; simulation allowed only in local non-prod dev
    if (isProductionEnvironment()) {
      return NextResponse.json(
        { success: false, error: "Ödeme altyapısı (PayTR) üretim ortamında yapılandırılmamış." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: "3d_simulation",
      merchantOid: safeMerchantOid,
      paymentAmountKurus,
      totalAmount: validation.summary.totalAmount,
      userBasketBase64,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "PayTR ödeme oturumu başlatılamadı." },
      { status: 500 }
    );
  }
}
