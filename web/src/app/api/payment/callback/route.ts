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
  recordPaymentAudit,
  releaseCheckoutHold,
  transitionPendingOrderPayment,
} from "@/lib/order-store";
import { sendOrderConfirmationEmail } from "@/lib/order-mailer";

const OK_RESPONSE = () =>
  new NextResponse("OK", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });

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
    let currency = "";
    let testMode = "";
    let hash = "";
    let failedReason = "";

    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      merchantOid = String(formData.get("merchant_oid") || "");
      status = String(formData.get("status") || "");
      totalAmount = String(formData.get("total_amount") || "");
      paymentAmount = String(formData.get("payment_amount") || "");
      currency = String(formData.get("currency") || "");
      testMode = String(formData.get("test_mode") || "");
      hash = String(formData.get("hash") || "");
      failedReason = `${formData.get("failed_reason_code") || ""} ${formData.get("failed_reason_msg") || ""}`;
    } else {
      try {
        const body = await request.json();
        merchantOid = String(body.merchant_oid || "");
        status = String(body.status || "");
        totalAmount = String(body.total_amount || "");
        paymentAmount = String(body.payment_amount || "");
        currency = String(body.currency || "");
        testMode = String(body.test_mode || "");
        hash = String(body.hash || "");
        failedReason = `${body.failed_reason_code || ""} ${body.failed_reason_msg || ""}`;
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

    const isSuccess = status === "success";
    const existing = await findOrderByNumber(merchantOid);

    if (!existing) {
      // A verified payment with no order is kept for reconciliation. The OK is sent only after the record is saved,
      // so a failed write makes PayTR retry.
      if (isSuccess) {
        await recordPaymentAudit({ kind: "callback_unknown_order", merchantOid, status, totalAmount, paymentAmount });
      }
      return OK_RESPONSE();
    }

    // A failed order can still become paid: the card may be charged after a decline and a retry under the same merchant_oid.
    // Paid, refunded and cancelled orders are final here, so a retried or late notification is acknowledged without touching the order.
    const isLateSuccess = isSuccess && existing.paymentStatus === "failed";
    if (existing.paymentStatus !== "pending" && !isLateSuccess) {
      if (isSuccess && existing.paymentStatus !== "paid") {
        await recordPaymentAudit({
          kind: "callback_after_final_state",
          merchantOid,
          status,
          totalAmount,
          paymentAmount,
          detail: existing.paymentStatus,
        });
      }
      return OK_RESPONSE();
    }

    if (!isSuccess) {
      // PayTR's decline reason (e.g. 3D Secure failed, insufficient funds) is the only record of why a payment failed.
      // A failed audit write must not block the order update, so it is best effort.
      await recordPaymentAudit({
        kind: "payment_failed",
        merchantOid: existing.orderNumber,
        status,
        totalAmount,
        paymentAmount,
        detail: failedReason.trim().slice(0, 300),
      }).catch(() => false);
      // PayTR sends merchant_oid without the order number's hyphens, so the write uses the stored order number.
      await transitionPendingOrderPayment(existing.orderNumber, { paymentStatus: "failed", orderStatus: "cancelled" });
      await releaseCheckoutHold(existing.orderNumber);
      return OK_RESPONSE();
    }

    if (currency && currency.trim().toUpperCase() !== "TL") {
      await recordPaymentAudit({
        kind: "callback_currency_mismatch",
        merchantOid,
        status,
        totalAmount,
        paymentAmount,
        detail: currency.trim(),
      });
      return new NextResponse("CURRENCY_MISMATCH", {
        status: 400,
        headers: { "Content-Type": "text/plain" },
      });
    }

    if (testMode === "1" && getEnv("PAYTR_TEST_MODE") !== "1") {
      await recordPaymentAudit({
        kind: "callback_test_mode_rejected",
        merchantOid,
        status,
        totalAmount,
        paymentAmount,
        detail: "test_mode=1",
      });
      return new NextResponse("TEST_MODE_REJECTED", {
        status: 403,
        headers: { "Content-Type": "text/plain" },
      });
    }

    const expectedKurus = Math.round(existing.totalAmount * 100);
    const receivedTotalKurus = Number(totalAmount);
    const receivedBaseKurus = paymentAmount ? Number(paymentAmount) : receivedTotalKurus;

    // In PayTR, total_amount may be greater than payment_amount when customer selects
    // an installment plan with interest (vade farkı), but must never be less than base order amount.
    if (
      !Number.isInteger(receivedTotalKurus) ||
      !Number.isInteger(receivedBaseKurus) ||
      receivedTotalKurus < expectedKurus ||
      receivedBaseKurus !== expectedKurus
    ) {
      await recordPaymentAudit({
        kind: "callback_amount_mismatch",
        merchantOid,
        status,
        totalAmount,
        paymentAmount,
        detail: String(existing.totalAmount),
      });
      return new NextResponse("AMOUNT_MISMATCH", {
        status: 400,
        headers: { "Content-Type": "text/plain" },
      });
    }

    // Stock is deducted before the order is marked paid: if the deduction fails, the callback returns 500 and PayTR retries.
    const baseOrder = await deductStockForOrder(existing);
    const nextOrderStatus = existing.orderStatus === "cancelled" ? ("received" as const) : existing.orderStatus;
    const moved = await transitionPendingOrderPayment(
      existing.orderNumber,
      { paymentStatus: "paid", orderStatus: nextOrderStatus },
      existing.paymentStatus
    );
    if (!moved) {
      // The order changed while this callback ran. The 500 makes PayTR retry, and the retry is recorded by the final-state branch.
      throw new Error("ORDER_STATE_CHANGED_DURING_CALLBACK");
    }
    if (isLateSuccess) {
      await recordPaymentAudit({ kind: "late_success_applied", merchantOid, status, totalAmount, paymentAmount, detail: "failed" });
    }

    // The customer has paid, so the confirmation goes out even on a stock shortfall. The owner is alerted by deductStockForOrder.
    if (baseOrder.stockShortfall) {
      console.error("[payment-callback] STOCK_SHORTFALL", existing.orderNumber);
    }
    await sendOrderConfirmationEmail({
      ...baseOrder,
      paymentStatus: "paid",
      orderStatus: nextOrderStatus,
    });

    return OK_RESPONSE();
  } catch {
    return new NextResponse("INTERNAL_ERROR", {
      status: 500,
      headers: { "Content-Type": "text/plain" },
    });
  }
}
