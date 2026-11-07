/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyPaytrCallbackHash } from "@/lib/payment-service";
import { isIyzicoConfigured, retrieveIyzicoPaymentDetail } from "@/lib/iyzico-service";
import { findOrderByNumber, saveOrderRecord } from "@/lib/order-store";

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let token = "";
    let merchantOid = "";
    let status = "";
    let totalAmount = "";
    let hash = "";

    if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      token = String(formData.get("token") || "");
      merchantOid = String(formData.get("merchant_oid") || "");
      status = String(formData.get("status") || "");
      totalAmount = String(formData.get("total_amount") || "");
      hash = String(formData.get("hash") || "");
    } else {
      try {
        const body = await request.json();
        token = String(body.token || "");
        merchantOid = String(body.merchant_oid || "");
        status = String(body.status || "");
        totalAmount = String(body.total_amount || "");
        hash = String(body.hash || "");
      } catch {}
    }

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://missbetyy.com";

    // 1. iyzico Callback Handling
    if (token) {
      if (!isIyzicoConfigured()) {
        return new NextResponse("iyzico credentials not configured", { status: 503 });
      }

      const result = await retrieveIyzicoPaymentDetail(token);
      const orderNumber = result.basketId || merchantOid;

      if (result.success && orderNumber) {
        const existing = await findOrderByNumber(orderNumber);
        if (existing) {
          await saveOrderRecord({
            ...existing,
            paymentStatus: "paid",
          });
        }
        return NextResponse.redirect(`${baseUrl.replace(/\/+$/, "")}/checkout?orderNumber=${orderNumber}&paymentStatus=paid`, 303);
      }

      return NextResponse.redirect(`${baseUrl.replace(/\/+$/, "")}/checkout?paymentStatus=failed&error=${encodeURIComponent(result.errorMessage || "Ödeme onaylanamadı.")}`, 303);
    }

    // 2. PayTR Webhook Handling
    const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
    const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();

    if (!merchantKey || !merchantSalt) {
      return NextResponse.json({ error: "POS credentials not configured" }, { status: 503 });
    }

    if (!merchantOid || !status || !totalAmount || !hash) {
      return new NextResponse("BAD_REQUEST", { status: 400 });
    }

    const valid = await verifyPaytrCallbackHash(
      merchantOid,
      status,
      totalAmount,
      merchantSalt,
      merchantKey,
      hash
    );

    if (!valid) {
      return new NextResponse("PAYTR notification failed: bad hash", { status: 403 });
    }

    const existing = await findOrderByNumber(merchantOid);
    if (existing) {
      if (existing.paymentStatus === "paid") {
        return new NextResponse("OK", { status: 200 });
      }
      const expectedKurus = Math.round(existing.totalAmount * 100);
      if (status === "success" && Number(totalAmount) !== expectedKurus) {
        return new NextResponse("AMOUNT_MISMATCH", { status: 400 });
      }
      await saveOrderRecord({
        ...existing,
        paymentStatus: status === "success" ? "paid" : "failed",
      });
    }

    return new NextResponse("OK", { status: 200 });
  } catch {
    return new NextResponse("INTERNAL_ERROR", { status: 500 });
  }
}
