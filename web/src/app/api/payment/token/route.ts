/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { createPaytrTokenHash, verifyCartPrices } from "@/lib/payment-service";
import { loadCurrentProductsCatalog } from "@/lib/order-store";
import { getRequestIp } from "@/lib/auth/runtime";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { items, email, orderNumber } = body;

    const catalog = await loadCurrentProductsCatalog();
    const validation = verifyCartPrices(items, catalog);
    if (!validation.valid || !validation.summary) {
      return NextResponse.json(
        { success: false, error: validation.error || "Sepet doğrulanamadı." },
        { status: 400 }
      );
    }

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

    if (!merchantId || !merchantKey || !merchantSalt) {
      return NextResponse.json({
        success: true,
        mode: "3d_simulation",
        merchantOid: orderNumber || `MB2026${Date.now()}`,
        paymentAmountKurus,
        totalAmount: validation.summary.totalAmount,
        userBasketBase64,
      });
    }

    const userIp = getRequestIp(request);
    const merchantOid = String(orderNumber || `MB2026${Date.now()}`).replace(/[^a-zA-Z0-9]/g, "");
    const customerEmail = typeof email === "string" && email.includes("@") ? email.trim() : "musteri@missbetyy.com";
    const testMode = process.env.PAYTR_TEST_MODE === "1" ? 1 : 0;

    const paytrToken = await createPaytrTokenHash({
      merchantId,
      userIp,
      merchantOid,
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
      merchantOid,
      paymentAmountKurus,
      totalAmount: validation.summary.totalAmount,
      userBasketBase64,
      paytrToken,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Ödeme oturumu başlatılamadı." },
      { status: 500 }
    );
  }
}
