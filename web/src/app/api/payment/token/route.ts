/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { createPaytrTokenHash, verifyCartPrices } from "@/lib/payment-service";
import { isIyzicoConfigured, initializeIyzicoCheckoutForm } from "@/lib/iyzico-service";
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
      identityNumber,
      address,
      city,
      district,
      billingAddress,
    } = body;

    const catalog = await loadCurrentProductsCatalog();
    const validation = verifyCartPrices(items, catalog);
    if (!validation.valid || !validation.summary) {
      return NextResponse.json(
        { success: false, error: validation.error || "Sepet doğrulanamadı." },
        { status: 400 }
      );
    }

    const safeOrderNumber = String(orderNumber || `MB2026${Date.now()}`).replace(/[^a-zA-Z0-9]/g, "");
    const userIp = getRequestIp(request);
    const customerEmail = typeof email === "string" && email.includes("@") ? email.trim() : "musteri@missbetyy.com";
    const [firstName = "Misafir", ...restName] = (fullName || "Misafir Müşteri").trim().split(" ");
    const lastName = restName.join(" ") || "Müşteri";

    // 1. PRIORITY: iyzico Checkout Form (if configured)
    if (isIyzicoConfigured()) {
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://missbetyy.com";
      const callbackUrl = `${baseUrl.replace(/\/+$/, "")}/api/payment/callback`;

      const iyzicoResult = await initializeIyzicoCheckoutForm({
        orderNumber: safeOrderNumber,
        summary: validation.summary,
        buyer: {
          id: `cust-${safeOrderNumber}`,
          name: firstName,
          surname: lastName,
          gsmNumber: phone || "+905320532085",
          email: customerEmail,
          identityNumber: identityNumber || "11111111111",
          registrationAddress: address || "Sarıyakup Karaman Cd. Karatay Konya",
          ip: userIp,
          city: city || "Konya",
          district: district || "Karatay",
        },
        shippingAddress: {
          contactName: fullName || "Müşteri",
          city: city || "Konya",
          address: address || "Sarıyakup Karaman Cd. Karatay Konya",
        },
        billingAddress: {
          contactName: billingAddress?.contactName || fullName || "Müşteri",
          city: billingAddress?.city || city || "Konya",
          address: billingAddress?.address || address || "Sarıyakup Karaman Cd. Karatay Konya",
        },
        callbackUrl,
      });

      if (iyzicoResult.success) {
        return NextResponse.json({
          success: true,
          mode: "iyzico_checkout",
          token: iyzicoResult.token,
          checkoutFormContent: iyzicoResult.checkoutFormContent,
          paymentPageUrl: iyzicoResult.paymentPageUrl,
          merchantOid: safeOrderNumber,
          totalAmount: validation.summary.totalAmount,
        });
      }

      // If iyzico returns an error, surface it
      return NextResponse.json(
        { success: false, error: `iyzico hatası: ${iyzicoResult.error}` },
        { status: 502 }
      );
    }

    // 2. ALTERNATIVE: PayTR (if configured)
    const merchantId = process.env.PAYTR_MERCHANT_ID?.trim();
    const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
    const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();

    const paymentAmountKurus = Math.round(validation.summary.totalAmount * 100);
    const basketPayload = validation.summary.items.map((item) => [
      `${item.title} (${item.size} / ${item.color})`,
      String(item.unitPrice.toFixed(2)),
      item.quantity,
    ]);
    const userBasketBase64 = Buffer.from(JSON.stringify(basketPayload), "utf8").toString("base64");

    if (merchantId && merchantKey && merchantSalt) {
      const testMode = process.env.PAYTR_TEST_MODE === "1" ? 1 : 0;
      const paytrToken = await createPaytrTokenHash({
        merchantId,
        userIp,
        merchantOid: safeOrderNumber,
        email: customerEmail,
        paymentAmount: paymentAmountKurus,
        userBasketBase64,
        noInstallment: 0,
        maxInstallment: 12,
        currency: "TL",
        testMode,
        merchantSalt,
        merchantKey,
      });

      return NextResponse.json({
        success: true,
        mode: "live_pos",
        merchantId,
        merchantOid: safeOrderNumber,
        paymentAmountKurus,
        totalAmount: validation.summary.totalAmount,
        userBasketBase64,
        paytrToken,
      });
    }

    // 3. SECURE FALLBACK: 3D Secure Simulation
    return NextResponse.json({
      success: true,
      mode: "3d_simulation",
      merchantOid: safeOrderNumber,
      paymentAmountKurus,
      totalAmount: validation.summary.totalAmount,
      userBasketBase64,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Ödeme oturumu başlatılamadı." },
      { status: 500 }
    );
  }
}
