/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { CustomerUser, Order, OrderItem } from "@/types";
import { verifyCartPrices } from "@/lib/payment-service";
import { isAdminRequest } from "@/lib/crypto-auth";
import { getAuthService, getSessionTokenFromRequest } from "@/lib/auth/runtime";
import {
  findOrderByNumber,
  loadAllOrders,
  loadCurrentProductsCatalog,
  saveOrderRecord,
} from "@/lib/order-store";

const UNAUTHORIZED_RESPONSE = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

function normalizePhoneDigits(phone?: string): string {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

export async function GET(request: NextRequest) {
  const isAdmin = await isAdminRequest(request);

  if (!isAdmin) {
    const token = getSessionTokenFromRequest(request);
    const meResult = await getAuthService().me(token);
    const customer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;

    if (!customer) {
      return UNAUTHORIZED_RESPONSE();
    }

    const allOrders = await loadAllOrders();
    const customerEmail = (customer.email || "").trim().toLowerCase();
    const savedPhones = new Set(
      (customer.savedAddresses || [])
        .map((addr) => normalizePhoneDigits(addr.phone))
        .filter((digits) => digits.length === 10)
    );

    const customerOrders = allOrders.filter((order) => {
      const orderEmail = (order.customerEmail || "").trim().toLowerCase();
      if (customerEmail && orderEmail && orderEmail === customerEmail) {
        return true;
      }
      const orderPhoneDigits = normalizePhoneDigits(order.customerPhone);
      if (orderPhoneDigits.length === 10 && savedPhones.has(orderPhoneDigits)) {
        return true;
      }
      return false;
    });

    return NextResponse.json({ orders: customerOrders });
  }

  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = await findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  }

  const orders = await loadAllOrders();
  return NextResponse.json({ orders });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      boutiqueId,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      shippingCity,
      shippingDistrict,
      shippingPostalCode,
      notes,
      paymentMethod,
      items,
    } = body;

    if (!customerName || !customerPhone || !shippingAddress || !items || items.length === 0) {
      return NextResponse.json(
        { error: "Lütfen zorunlu alanları (Ad Soyad, Telefon, Adres, Ürünler) eksiksiz doldurunuz." },
        { status: 400 }
      );
    }

    const cleanPhone = String(customerPhone).trim();
    if (!/^[0-9+\s()-]{10,20}$/.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00)." },
        { status: 400 }
      );
    }

    const currentCatalog = await loadCurrentProductsCatalog();
    const cartValidation = verifyCartPrices(items, currentCatalog);

    if (!cartValidation.valid || !cartValidation.summary) {
      return NextResponse.json(
        { error: cartValidation.error || "Sepet tutarı doğrulanamadı." },
        { status: 400 }
      );
    }

    const { summary } = cartValidation;
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const requestedOrderNumber =
      typeof body.orderNumber === "string" && /^[a-zA-Z0-9-]{4,64}$/.test(body.orderNumber.trim())
        ? body.orderNumber.trim()
        : null;
    const orderNumber = requestedOrderNumber || `MB-2026-${randomDigits}`;
    const orderId = `ord-${Date.now()}-${randomDigits}`;

    const orderItems: OrderItem[] = summary.items.map((item, idx) => ({
      id: `item-${orderId}-${idx}`,
      orderId,
      productId: item.productId,
      productTitle: item.title,
      size: item.size,
      color: item.color,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
    }));

    let resolvedCustomerEmail = customerEmail ? String(customerEmail).trim() : "";
    if (!resolvedCustomerEmail) {
      try {
        const token = getSessionTokenFromRequest(request);
        if (token) {
          const meResult = await getAuthService().me(token);
          const sessionCustomer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;
          if (sessionCustomer?.email) {
            resolvedCustomerEmail = sessionCustomer.email.trim();
          }
        }
      } catch {}
    }

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: boutiqueId || "b_misbetyy",
      customerName: String(customerName).trim(),
      customerEmail: resolvedCustomerEmail,
      customerPhone: cleanPhone,
      shippingAddress: String(shippingAddress).trim(),
      shippingCity: shippingCity ? String(shippingCity).trim() : "Konya",
      shippingDistrict: shippingDistrict ? String(shippingDistrict).trim() : "Karatay",
      shippingPostalCode: shippingPostalCode ? String(shippingPostalCode).trim() : "",
      notes: notes ? String(notes).trim() : "",
      paymentMethod: paymentMethod || "credit_card",
      paymentStatus: "pending",
      orderStatus: "received",
      totalAmount: summary.totalAmount,
      shippingFee: summary.shippingFee,
      discountAmount: 0,
      items: orderItems,
      createdAt: new Date().toISOString(),
    };

    await saveOrderRecord(newOrder);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: newOrder,
    });
  } catch (error) {
    console.error("Order creation error:", error);
    return NextResponse.json(
      { error: "Sipariş oluşturulurken sunucu hatası meydana geldi." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  try {
    const body = await request.json();
    const { orderNumber, orderStatus, paymentStatus, trackingNumber } = body;

    if (!orderNumber || typeof orderNumber !== "string") {
      return NextResponse.json({ error: "Order number is required" }, { status: 400 });
    }

    const existing = await findOrderByNumber(orderNumber);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated: Order = {
      ...existing,
      orderStatus: orderStatus ?? existing.orderStatus,
      paymentStatus: paymentStatus ?? existing.paymentStatus,
      trackingNumber: trackingNumber ?? existing.trackingNumber,
    };

    await saveOrderRecord(updated);

    return NextResponse.json({
      success: true,
      order: updated,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
