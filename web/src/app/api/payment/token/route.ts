/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  buildPaytrBasketBase64,
  formatPaytrMerchantOid,
  isPaytrConfigured,
  requestPaytrIframeToken,
  verifyCartPrices,
} from "@/lib/payment-service";
import { loadCurrentProductsCatalog } from "@/lib/order-store";
import { getRequestIp } from "@/lib/auth/runtime";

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
    } = body;

    const catalog = await loadCurrentProductsCatalog();
    const validation = verifyCartPrices(items, catalog);
    if (!validation.valid || !validation.summary) {
      return NextResponse.json(
        { success: false, error: validation.error || "Sepet doğrulanamadı." },
        { status: 400 }
      );
    }

    const displayOrderNumber = String(orderNumber || `MB-2026-${Math.floor(1000 + Math.random() * 9000)}`).trim();
    const safeMerchantOid = formatPaytrMerchantOid(displayOrderNumber);
    const userIp = getRequestIp(request);
    const customerEmail =
      typeof email === "string" && email.includes("@")
        ? email.trim()
        : "musteri@missbetyy.com";

    const paymentAmountKurus = Math.round(validation.summary.totalAmount * 100);
    const userBasketBase64 = buildPaytrBasketBase64(validation.summary);

    // 1. LIVE / SANDBOX PAYTR IFRAME API (Step 1: get-token)
    if (isPaytrConfigured()) {
      const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://missbetyy.com").replace(/\/+$/, "");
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

    // 2. PRE-CREDENTIALS FALLBACK: PayTR 3D Secure Demo Simulation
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
