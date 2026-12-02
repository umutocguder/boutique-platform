/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import {
  applyRefundOutcome,
  findOrderByNumber,
  listPendingPaytrRefunds,
  listRecentPaymentAudit,
  recordPaymentAudit,
  resolvePendingPaytrRefund,
} from "@/lib/order-store";

const UNAUTHORIZED_RESPONSE = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  const [audit, pendingRefunds] = await Promise.all([
    listRecentPaymentAudit(100),
    listPendingPaytrRefunds(),
  ]);
  return NextResponse.json({ audit, pendingRefunds });
}

// Clears a stuck refund claim after the admin checked PayTR's panel. The outcome is written to payment_audit.
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  const body = await request.json().catch(() => null);
  const refundId = typeof body?.refundId === "string" ? body.refundId.trim() : "";
  const status = body?.status;
  if (!refundId || refundId.length > 100 || (status !== "succeeded" && status !== "failed")) {
    return NextResponse.json({ error: "Geçersiz iade kaydı veya durum." }, { status: 400 });
  }

  // A refund PayTR confirmed must also be booked on the order, otherwise the remaining refundable amount stays
  // too high and the same money could be refunded twice.
  if (status === "succeeded") {
    const claim = (await listPendingPaytrRefunds()).find((r) => r.id === refundId);
    const order = claim ? await findOrderByNumber(claim.orderNumber) : null;
    if (!claim || !order) {
      return NextResponse.json({ error: "Bekleyen iade kaydı bulunamadı." }, { status: 404 });
    }
    const alreadyRefunded = Number(order.refundAmount || 0);
    if (!claim.appliedToOrder) {
      const refundAmount = Number((alreadyRefunded + claim.requestedAmount).toFixed(2));
      // shortcut: stock is not put back here; the admin adjusts it in the product editor if the goods came back.
      const booked = await applyRefundOutcome(
        order.orderNumber,
        alreadyRefunded,
        {
          orderStatus: refundAmount >= order.totalAmount ? "cancelled" : order.orderStatus,
          refundAmount,
          refundedAt: new Date().toISOString(),
          refundReason: "PayTR panelinden doğrulanan iade",
          paytrReferenceNo: claim.paytrReferenceNo ?? order.paytrReferenceNo ?? null,
          returnRequest: order.returnRequest,
          stockDeducted: Boolean(order.stockDeducted),
        },
        refundId
      );
      if (!booked) {
        return NextResponse.json(
          { error: "Sipariş iade tutarı değişmiş. Sayfayı yenileyip PayTR panelini tekrar kontrol edin." },
          { status: 409 }
        );
      }
    }
  }

  const orderNumber = await resolvePendingPaytrRefund(refundId, status);
  if (!orderNumber) {
    return NextResponse.json({ error: "Bekleyen iade kaydı bulunamadı." }, { status: 404 });
  }

  await recordPaymentAudit({
    kind: "refund_manual_resolution",
    merchantOid: orderNumber,
    status,
    detail: refundId,
  });
  return NextResponse.json({ success: true });
}
