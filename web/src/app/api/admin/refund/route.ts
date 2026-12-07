/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import {
  formatPaytrMerchantOid,
  parseRequestedRefundAmount,
  requestPaytrRefund,
} from "@/lib/payment-service";
import {
  applyRefundOutcome,
  claimPaytrRefund,
  findOrderByNumber,
  recordPaymentAudit,
  restockOrderItems,
  settlePaytrRefund,
} from "@/lib/order-store";
import { sendOrderRefundedEmail } from "@/lib/order-mailer";
import type { Order } from "@/types";

const UNAUTHORIZED_RESPONSE = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

function quoteRefund(order: Order): { alreadyRefunded: number; remainingRefundable: number } {
  const alreadyRefunded = Number(order.refundAmount || 0);
  return {
    alreadyRefunded,
    remainingRefundable: Math.max(0, Number((order.totalAmount - alreadyRefunded).toFixed(2))),
  };
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  try {
    const body = await request.json();
    const { orderNumber, returnAmount, reason } = body;

    if (!orderNumber || typeof orderNumber !== "string") {
      return NextResponse.json(
        { error: "Sipariş numarası gereklidir." },
        { status: 400 }
      );
    }

    const order = await findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json(
        { error: "İade edilecek sipariş bulunamadı." },
        { status: 404 }
      );
    }

    if (order.paymentStatus !== "paid" && order.paymentStatus !== "refunded") {
      return NextResponse.json(
        {
          error:
            "Yalnızca ödemesi başarıyla tamamlanmış siparişler için iade işlemi başlatılabilir.",
        },
        { status: 400 }
      );
    }

    const firstQuote = quoteRefund(order);
    if (firstQuote.remainingRefundable <= 0) {
      return NextResponse.json(
        { error: "Bu siparişin tüm tutarı zaten iade edilmiş." },
        { status: 400 }
      );
    }

    const firstAttempt = parseRequestedRefundAmount(returnAmount, firstQuote.remainingRefundable);
    if ("error" in firstAttempt) {
      return NextResponse.json({ error: firstAttempt.error }, { status: 400 });
    }

    // Claim first: while this row is pending, no other request can start a PayTR refund for the order.
    const claimId = await claimPaytrRefund(order.orderNumber, firstAttempt.amount);
    if (!claimId) {
      return NextResponse.json(
        { error: "Bu sipariş için devam eden bir iade işlemi var. Lütfen sonucunu bekleyin." },
        { status: 409 }
      );
    }

    // Read again after the claim: a refund that finished between the first read and the claim changes the amount.
    const current = await findOrderByNumber(orderNumber);
    const currentQuote = current ? quoteRefund(current) : null;
    const currentAttempt =
      current && currentQuote && (current.paymentStatus === "paid" || current.paymentStatus === "refunded")
        ? parseRequestedRefundAmount(returnAmount, currentQuote.remainingRefundable)
        : null;
    if (!current || !currentQuote || !currentAttempt || !("amount" in currentAttempt) || currentAttempt.amount !== firstAttempt.amount) {
      await settlePaytrRefund(claimId, "failed");
      return NextResponse.json(
        { error: "Sipariş iade durumu değişti. Lütfen sayfayı yenileyip tekrar deneyin." },
        { status: 409 }
      );
    }

    const requestedAmount = currentAttempt.amount;
    const { alreadyRefunded } = currentQuote;

    // Call PayTR refund API with exactly the recorded amount
    const refundResult = await requestPaytrRefund({
      merchantOid: formatPaytrMerchantOid(current.orderNumber),
      returnAmount: requestedAmount,
    });

    if (!refundResult.success) {
      if (refundResult.unknownOutcome) {
        // The claim stays pending because PayTR may already have refunded the money. Reconcile it before any other refund.
        await recordPaymentAudit({
          kind: "refund_unknown_outcome",
          merchantOid: current.orderNumber,
          totalAmount: String(requestedAmount),
          detail: claimId,
        });
        return NextResponse.json(
          { error: "PayTR iade sonucu doğrulanamadı. İşlem PayTR panelinden kontrol edilmelidir." },
          { status: 502 }
        );
      }
      await settlePaytrRefund(claimId, "failed");
      return NextResponse.json(
        {
          error: refundResult.error || "PayTR iade işlemi onaylanmadı.",
          errNo: refundResult.errNo,
        },
        { status: 400 }
      );
    }

    const newRefundAmount = Number((alreadyRefunded + requestedAmount).toFixed(2));
    const isFullyRefunded = newRefundAmount >= current.totalAmount;
    const nowIso = new Date().toISOString();

    // Returned items go back to stock when their return is covered. A full refund puts back remaining un-restocked items.
    const openReturn = current.returnRequest && !["completed", "rejected"].includes(current.returnRequest.status)
      ? current.returnRequest
      : undefined;
    const returnedItemsTotal = openReturn
      ? current.items
          .filter((item) => openReturn.itemIds.length === 0 || openReturn.itemIds.includes(item.id))
          .reduce((sum, item) => sum + Number(item.subtotal || item.unitPrice * item.quantity || 0), 0)
      : 0;
    const coversOpenReturn = Boolean(openReturn) && (isFullyRefunded || requestedAmount + 0.01 >= returnedItemsTotal);
    const restockAll = !openReturn && isFullyRefunded && Boolean(current.stockDeducted);
    const restockReturnItems = coversOpenReturn && Boolean(current.stockDeducted);
    const allItemsTargetedByReturn = Boolean(
      restockReturnItems &&
        openReturn &&
        (openReturn.itemIds.length === 0 ||
          current.items.every((item) => openReturn.itemIds.includes(item.id)))
    );

    const nextReturnRequest = current.returnRequest
      ? coversOpenReturn
        ? {
            ...current.returnRequest,
            status: "completed" as const,
            resolvedAt: nowIso,
          }
        : current.returnRequest
      : undefined;
    const nextOrderStatus = isFullyRefunded ? ("cancelled" as const) : current.orderStatus;
    const nextStockDeducted = restockAll || allItemsTargetedByReturn ? false : Boolean(current.stockDeducted);
    const refundReason = reason ? String(reason).trim() : "Yönetici Masası İadesi";

    // Targeted write, guarded by the refund amount this refund was calculated from. A failure here leaves the claim pending.
    const applied = await applyRefundOutcome(
      current.orderNumber,
      alreadyRefunded,
      {
        orderStatus: nextOrderStatus,
        refundAmount: newRefundAmount,
        refundedAt: nowIso,
        refundReason,
        paytrReferenceNo: refundResult.referenceNo ?? null,
        returnRequest: nextReturnRequest,
        stockDeducted: nextStockDeducted,
      },
      claimId
    );
    if (!applied) {
      await recordPaymentAudit({
        kind: "refund_stale_order",
        merchantOid: current.orderNumber,
        totalAmount: String(requestedAmount),
        detail: refundResult.referenceNo ?? "",
      });
      return NextResponse.json(
        { error: "İade PayTR üzerinde gerçekleşti ancak sipariş kaydı güncellenemedi. Manuel kontrol gerekir." },
        { status: 500 }
      );
    }

    if (restockAll) {
      await restockOrderItems(current);
    } else if (restockReturnItems && openReturn) {
      await restockOrderItems(current, openReturn.itemIds);
    }

    await settlePaytrRefund(claimId, "succeeded", refundResult.referenceNo ?? null);

    const updatedOrder: Order = {
      ...current,
      paymentStatus: "refunded",
      orderStatus: nextOrderStatus,
      refundAmount: newRefundAmount,
      refundedAt: nowIso,
      refundReason,
      paytrReferenceNo: refundResult.referenceNo ?? undefined,
      stockDeducted: nextStockDeducted,
      ...(nextReturnRequest ? { returnRequest: nextReturnRequest } : {}),
    };

    await sendOrderRefundedEmail(updatedOrder);

    const { encryptedIdentityNumber: _enc, ...safeUpdatedOrder } = updatedOrder;

    return NextResponse.json({
      success: true,
      message: `${requestedAmount} ₺ tutarındaki iade PayTR üzerinden başarıyla gerçekleştirildi.`,
      order: safeUpdatedOrder,
      refundResult,
    });
  } catch (error: any) {
    console.error("Refund processing error:", error);
    return NextResponse.json(
      { error: "İade işlemi sırasında sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
