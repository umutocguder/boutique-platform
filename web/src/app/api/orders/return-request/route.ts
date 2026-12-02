/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import type { CustomerUser, Order, ReturnRequest } from "@/types";
import { isAdminRequest } from "@/lib/admin-request";
import { getAuthService, getSessionTokenFromRequest } from "@/lib/auth/runtime";
import { customerOwnsOrder } from "@/lib/personal-data-guards";
import { getEnv } from "@/lib/runtime-env";
import {
  applyReturnRequestUpdate,
  findOrderByNumber,
  loadCurrentSettings,
} from "@/lib/order-store";

function sanitizeOrder(order: Order): Order {
  const { encryptedIdentityNumber: _enc, ...rest } = order;
  return rest;
}

export async function POST(request: NextRequest) {
  try {
    const token = getSessionTokenFromRequest(request);
    const meResult = await getAuthService().me(token);
    const customer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;

    if (!customer) {
      return NextResponse.json(
        { error: "İade talebi oluşturmak için giriş yapmanız gerekiyor." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const orderNumber = String(body?.orderNumber || "").trim();
    const itemIds = Array.isArray(body?.itemIds) ? body.itemIds.map(String) : [];
    const reason = String(body?.reason || "").trim();
    const note = String(body?.note || "").trim();

    if (!orderNumber) {
      return NextResponse.json({ error: "Sipariş numarası gereklidir." }, { status: 400 });
    }
    if (!reason || reason.length < 3 || reason.length > 500) {
      return NextResponse.json({ error: "Lütfen geçerli bir iade nedeni seçiniz (3-500 karakter)." }, { status: 400 });
    }
    if (note.length > 1000) {
      return NextResponse.json({ error: "İade notu en fazla 1000 karakter olabilir." }, { status: 400 });
    }

    const order = await findOrderByNumber(orderNumber);
    if (!order || !customerOwnsOrder(customer, order)) {
      return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });
    }

    if (order.paymentStatus !== "paid") {
      return NextResponse.json(
        { error: "Yalnızca ödemesi tamamlanmış siparişler için iade talebi açılabilir." },
        { status: 400 }
      );
    }

    if (order.orderStatus !== "delivered") {
      return NextResponse.json(
        { error: "Kolay iade talebi yalnızca 'Teslim Edildi' durumundaki siparişler için açılabilir." },
        { status: 400 }
      );
    }

    if (order.returnRequest && order.returnRequest.status !== "rejected") {
      return NextResponse.json(
        { error: "Bu sipariş için zaten aktif bir iade talebi bulunmaktadır." },
        { status: 409 }
      );
    }

    const settings = await loadCurrentSettings();
    const agreement = settings.returnAgreement;
    // The carrier agreement code comes from settings or server config, never from source code.
    const agreementCode = agreement?.agreementCode || getEnv("RETURN_AGREEMENT_CODE");
    if (!agreementCode) {
      return NextResponse.json(
        { error: "İade kargo anlaşma kodu yapılandırılmamış. Lütfen mağaza ile iletişime geçin." },
        { status: 503 }
      );
    }
    const policyDays = agreement?.policyDays || 14;

    // The window counts from delivery. Orders delivered before deliveredAt was recorded fall back to the order date.
    const windowStart = order.deliveredAt || order.createdAt;
    const elapsedDays = (Date.now() - new Date(windowStart).getTime()) / 86_400_000;
    if (elapsedDays > policyDays) {
      return NextResponse.json(
        { error: `Tüketici Kanunu kapsamında ${policyDays} günlük iade süresi dolmuştur.` },
        { status: 400 }
      );
    }

    const selectedItems =
      itemIds.length > 0
        ? order.items.filter((item) => itemIds.includes(item.id))
        : order.items;

    if (selectedItems.length === 0) {
      return NextResponse.json(
        { error: "Lütfen iade etmek istediğiniz en az bir ürün seçiniz." },
        { status: 400 }
      );
    }

    const remainingRefundable = Math.max(
      0,
      Number((order.totalAmount - Number(order.refundAmount || 0)).toFixed(2))
    );
    const rawItemsTotal = order.items.reduce((sum, item) => sum + item.subtotal, 0);
    const paidItemsTotal = Math.max(0, order.totalAmount - Number(order.shippingFee || 0));
    const selectedTotal = selectedItems.reduce((sum, item) => sum + item.subtotal, 0);
    const ratio = rawItemsTotal > 0 ? paidItemsTotal / rawItemsTotal : 1;
    const requestedAmount =
      selectedItems.length === order.items.length
        ? remainingRefundable
        : Math.min(remainingRefundable, Number((selectedTotal * ratio).toFixed(2)));

    const returnRequest: ReturnRequest = {
      id: `RET-${Date.now().toString(36).toUpperCase()}`,
      status: "requested",
      itemIds: selectedItems.map((i) => i.id),
      reason,
      ...(note ? { note: note.slice(0, 300) } : {}),
      returnCarrier: agreement?.carrierName || "Aras Kargo",
      returnShippingCode: agreementCode,
      requestedAmount,
      requestedAt: new Date().toISOString(),
    };

    const updatedOrder: Order = {
      ...order,
      returnRequest,
    };

    const saved = await applyReturnRequestUpdate(order.orderNumber, "paid", order.returnRequest, returnRequest);
    if (!saved) {
      return NextResponse.json(
        { error: "Sipariş az önce güncellendi. Lütfen sayfayı yenileyip tekrar deneyin." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      returnRequest,
      order: sanitizeOrder(updatedOrder),
    });
  } catch (err: unknown) {
    console.error("[return-request] create failed", err);
    return NextResponse.json({ error: "İade talebi oluşturulamadı" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const orderNumber = String(body?.orderNumber || "").trim();
    const status = body?.status as ReturnRequest["status"] | undefined;

    if (!orderNumber || !status || !["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Geçersiz iade talebi güncelleme verisi." }, { status: 400 });
    }

    const order = await findOrderByNumber(orderNumber);
    if (!order || !order.returnRequest) {
      return NextResponse.json({ error: "İade talebi bulunamadı." }, { status: 404 });
    }
    if (order.returnRequest.status === "completed") {
      return NextResponse.json(
        { error: "Tamamlanmış bir iade talebinin durumu değiştirilemez." },
        { status: 409 }
      );
    }

    const nextReturnRequest: ReturnRequest = {
      ...order.returnRequest,
      status,
      resolvedAt: new Date().toISOString(),
    };
    const updatedOrder: Order = { ...order, returnRequest: nextReturnRequest };

    const saved = await applyReturnRequestUpdate(
      order.orderNumber,
      order.paymentStatus,
      order.returnRequest,
      nextReturnRequest
    );
    if (!saved) {
      return NextResponse.json(
        { error: "Sipariş az önce güncellendi. Lütfen sayfayı yenileyip tekrar deneyin." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      order: sanitizeOrder(updatedOrder),
    });
  } catch {
    return NextResponse.json({ error: "İade talebi güncellenemedi." }, { status: 500 });
  }
}
