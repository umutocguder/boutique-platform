/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyPaytrCallbackHash } from "@/lib/payment-service";
import { getEnv } from "@/lib/runtime-env";
import {
  deductStockForOrder,
  findOrderByNumber,
  saveOrderRecord,
} from "@/lib/order-store";
import { sendOrderConfirmationEmail } from "@/lib/order-mailer";

/**
 * PayTR iFrame API - Step 2 (Bildirim URL / Callback Endpoint)
 * PayTR sends an asynchronous HTTP POST (`application/x-www-form-urlencoded`) to this URL
 * after a customer completes 3D Secure payment.
 * Must verify HMAC-SHA256 hash and respond with plain text "OK".
 */
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let merchantOid = "";
    let status = "";
    let totalAmount = "";
    let paymentAmount = "";
    let hash = "";

    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      merchantOid = String(formData.get("merchant_oid") || "");
      status = String(formData.get("status") || "");
      totalAmount = String(formData.get("total_amount") || "");
      paymentAmount = String(formData.get("payment_amount") || "");
      hash = String(formData.get("hash") || "");
    } else {
      try {
        const body = await request.json();
        merchantOid = String(body.merchant_oid || "");
        status = String(body.status || "");
        totalAmount = String(body.total_amount || "");
        paymentAmount = String(body.payment_amount || "");
        hash = String(body.hash || "");
      } catch {}
    }

    const merchantKey = getEnv("PAYTR_MERCHANT_KEY");
    const merchantSalt = getEnv("PAYTR_MERCHANT_SALT");

    if (!merchantKey || !merchantSalt) {
      return NextResponse.json(
        { error: "PayTR POS credentials not configured" },
        { status: 503 }
      );
    }

    if (!merchantOid || !status || !totalAmount || !hash) {
      return new NextResponse("BAD_REQUEST", {
        status: 400,
        headers: { "Content-Type": "text/plain" },
      });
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
      return new NextResponse("PAYTR notification failed: bad hash", {
        status: 403,
        headers: { "Content-Type": "text/plain" },
      });
    }

    const existing = await findOrderByNumber(merchantOid);
    if (existing) {
      // Idempotency: if already marked paid, immediately acknowledge with "OK"
      if (existing.paymentStatus === "paid") {
        return new NextResponse("OK", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      }

      const expectedKurus = Math.round(existing.totalAmount * 100);
      const receivedTotalKurus = Number(totalAmount);
      const receivedBaseKurus = paymentAmount ? Number(paymentAmount) : receivedTotalKurus;

      // In PayTR, total_amount may be greater than payment_amount when customer selects
      // an installment plan with interest (vade farkı), but must never be less than base order amount.
      if (
        status === "success" &&
        (receivedTotalKurus < expectedKurus || receivedBaseKurus !== expectedKurus)
      ) {
        return new NextResponse("AMOUNT_MISMATCH", {
          status: 400,
          headers: { "Content-Type": "text/plain" },
        });
      }

      const isSuccess = status === "success";
      const baseOrder = isSuccess ? await deductStockForOrder(existing) : existing;
      const updatedOrder = {
        ...baseOrder,
        paymentStatus: isSuccess ? ("paid" as const) : ("failed" as const),
        orderStatus: isSuccess
          ? existing.orderStatus === "cancelled"
            ? ("received" as const)
            : existing.orderStatus
          : ("cancelled" as const),
      };

      await saveOrderRecord(updatedOrder);

      if (isSuccess) {
        await sendOrderConfirmationEmail(updatedOrder);
      }
    }

    return new NextResponse("OK", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  } catch {
    return new NextResponse("INTERNAL_ERROR", {
      status: 500,
      headers: { "Content-Type": "text/plain" },
    });
  }
}
