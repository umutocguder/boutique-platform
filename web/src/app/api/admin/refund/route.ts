/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import { requestPaytrRefund, formatPaytrMerchantOid } from "@/lib/payment-service";
import { findOrderByNumber, saveOrderRecord } from "@/lib/order-store";
import { sendOrderRefundedEmail } from "@/lib/order-mailer";
import type { Order } from "@/types";

const UNAUTHORIZED_RESPONSE = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

    const alreadyRefunded = Number(order.refundAmount || 0);
    const remainingRefundable = Math.max(
      0,
      Number((order.totalAmount - alreadyRefunded).toFixed(2))
    );

    if (remainingRefundable <= 0) {
      return NextResponse.json(
        { error: "Bu siparişin tüm tutarı zaten iade edilmiş." },
        { status: 400 }
      );
    }

    // Default to remaining refundable amount if not specified or <= 0
    let requestedAmount =
      returnAmount !== undefined &&
      returnAmount !== null &&
      Number(returnAmount) > 0
        ? Number(returnAmount)
        : remainingRefundable;

    requestedAmount = Number(requestedAmount.toFixed(2));

    if (requestedAmount > remainingRefundable) {
      return NextResponse.json(
        {
          error: `Talep edilen iade tutarı (${requestedAmount} ₺), kalan iade edilebilir tutardan (${remainingRefundable} ₺) fazla olamaz.`,
        },
        { status: 400 }
      );
    }

    // Call PayTR refund API
    const paytrMerchantOid = formatPaytrMerchantOid(order.orderNumber);
    const refundResult = await requestPaytrRefund({
      merchantOid: paytrMerchantOid,
      returnAmount: requestedAmount,
    });

    if (!refundResult.success) {
      return NextResponse.json(
        {
          error: refundResult.error || "PayTR iade işlemi onaylanmadı.",
          errNo: refundResult.errNo,
        },
        { status: 400 }
      );
    }

    const newRefundAmount = Number((alreadyRefunded + requestedAmount).toFixed(2));
    const isFullyRefunded = newRefundAmount >= order.totalAmount;

    const updatedOrder: Order = {
      ...order,
      paymentStatus: "refunded",
      orderStatus: isFullyRefunded ? "cancelled" : order.orderStatus,
      refundAmount: newRefundAmount,
      refundedAt: new Date().toISOString(),
      refundReason: reason ? String(reason).trim() : "Yönetici Masası İadesi",
      paytrReferenceNo: refundResult.referenceNo || `REF-${Date.now()}`,
      ...(order.returnRequest
        ? {
            returnRequest: {
              ...order.returnRequest,
              status: "completed",
              resolvedAt: new Date().toISOString(),
            },
          }
        : {}),
    };

    await saveOrderRecord(updatedOrder);
    await sendOrderRefundedEmail(updatedOrder);

    return NextResponse.json({
      success: true,
      message: `${requestedAmount} ₺ tutarındaki iade PayTR üzerinden başarıyla gerçekleştirildi.`,
      order: updatedOrder,
      refundResult,
    });
  } catch (error: any) {
    console.error("Refund processing error:", error);
    return NextResponse.json(
      { error: error?.message || "İade işlemi sırasında sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
