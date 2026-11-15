/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { CustomerUser, Order, OrderItem, PaymentMethod } from "@/types";
import { verifyCartPrices } from "@/lib/payment-service";
import { isAdminRequest } from "@/lib/admin-request";
import { encryptSensitiveField } from "@/lib/auth/crypto";
import {
  getAuthService,
  getSessionTokenFromRequest,
  resolveMasterSecret,
} from "@/lib/auth/runtime";
import {
  deductStockForOrder,
  findOrderByNumber,
  hasCustomerPreviousPaidOrders,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
  loadOrdersForCustomer,
  loadOrdersPage,
  saveOrderRecord,
} from "@/lib/order-store";
import type { OrdersPageQuery } from "@/lib/order-store";
import { sendOrderConfirmationEmail, sendOrderShippedEmail } from "@/lib/order-mailer";

const UNAUTHORIZED_RESPONSE = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

function sanitizeOrderForClient(order: Order): Order {
  const { encryptedIdentityNumber: _encrypted, ...rest } = order;
  return rest;
}

function normalizePhoneDigits(phone?: string): string {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

const VALID_ORDER_STATUSES = new Set(["received", "preparing", "shipped", "delivered", "cancelled"]);
const VALID_PAYMENT_STATUSES = new Set(["pending", "paid", "failed", "refunded"]);
const VALID_PAYMENT_METHODS = new Set(["credit_card", "bank_transfer", "cash_on_delivery", "shopier"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const verifyOrderNumber = searchParams.get("verifyOrderNumber");

  // Non-PII order payment verification endpoint for PayTR return redirects
  if (verifyOrderNumber) {
    const order = await findOrderByNumber(verifyOrderNumber);
    if (!order) {
      return NextResponse.json({ exists: false, error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({
      exists: true,
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      totalAmount: order.totalAmount,
    });
  }

  const isAdmin = await isAdminRequest(request);

  if (!isAdmin) {
    const token = getSessionTokenFromRequest(request);
    const meResult = await getAuthService().me(token);
    const customer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;

    if (!customer) {
      return UNAUTHORIZED_RESPONSE();
    }

    const savedPhones = (customer.savedAddresses || [])
      .map((addr) => addr.phone)
      .filter((p): p is string => Boolean(p));

    const customerOrders = await loadOrdersForCustomer(customer.email, savedPhones);
    return NextResponse.json({ orders: customerOrders.map(sanitizeOrderForClient) });
  }

  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = await findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order: sanitizeOrderForClient(order) });
  }

  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || "50") || 50));
  const filterParam = searchParams.get("filter") as OrdersPageQuery["filter"] | null;
  const search = searchParams.get("q") || undefined;

  const result = await loadOrdersPage({
    page,
    limit,
    filter: filterParam || "all",
    search,
  });

  return NextResponse.json({
    orders: result.orders.map(sanitizeOrderForClient),
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: Math.max(1, Math.ceil(result.total / result.limit)),
    hasMore: result.hasMore,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      boutiqueId,
      customerName,
      customerEmail,
      customerPhone,
      identityNumber,
      shippingAddress,
      shippingCity,
      shippingDistrict,
      shippingPostalCode,
      notes,
      paymentMethod,
      couponCode,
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

    const [currentCatalog, settings, hasPreviousOrders] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadCurrentSettings(),
      hasCustomerPreviousPaidOrders(resolvedCustomerEmail, cleanPhone),
    ]);

    const cartValidation = verifyCartPrices(items, currentCatalog, {
      couponCode: typeof couponCode === "string" ? couponCode : undefined,
      coupons: settings.coupons,
      hasPreviousOrders,
      freeShippingThreshold: settings.freeShippingThreshold,
    });

    if (!cartValidation.valid || !cartValidation.summary) {
      return NextResponse.json(
        { error: cartValidation.error || "Sepet tutarı doğrulanamadı." },
        { status: 400 }
      );
    }

    const { summary } = cartValidation;
    const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
    const requestedOrderNumber =
      typeof body.orderNumber === "string" && /^[a-zA-Z0-9-]{4,64}$/.test(body.orderNumber.trim())
        ? body.orderNumber.trim()
        : null;
    const orderNumber = requestedOrderNumber || `MB-2026-${randomHex}`;

    const duplicate = await findOrderByNumber(orderNumber);
    if (duplicate) {
      return NextResponse.json(
        { error: "Bu sipariş numarası zaten mevcut. Lütfen tekrar deneyiniz." },
        { status: 409 }
      );
    }

    const normalizedPaymentMethod: PaymentMethod =
      typeof paymentMethod === "string" && VALID_PAYMENT_METHODS.has(paymentMethod)
        ? (paymentMethod as PaymentMethod)
        : "credit_card";
    const orderId = `ord-${Date.now()}-${randomHex}`;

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
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
    }));

    const cleanIdentityNumber =
      typeof identityNumber === "string" ? identityNumber.replace(/\D/g, "").slice(0, 11) : "";
    const encryptedIdentityNumber = cleanIdentityNumber
      ? encryptSensitiveField(cleanIdentityNumber, resolveMasterSecret())
      : undefined;

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: boutiqueId || "b_misbetyy",
      customerName: String(customerName).trim(),
      customerEmail: resolvedCustomerEmail,
      customerPhone: cleanPhone,
      ...(encryptedIdentityNumber ? { encryptedIdentityNumber } : {}),
      shippingAddress: String(shippingAddress).trim(),
      shippingCity: shippingCity ? String(shippingCity).trim() : "Konya",
      shippingDistrict: shippingDistrict ? String(shippingDistrict).trim() : "Karatay",
      shippingPostalCode: shippingPostalCode ? String(shippingPostalCode).trim() : "",
      notes: notes ? String(notes).trim() : "",
      paymentMethod: normalizedPaymentMethod,
      paymentStatus: "pending",
      orderStatus: "received",
      totalAmount: summary.totalAmount,
      shippingFee: summary.shippingFee,
      discountAmount: summary.discountAmount,
      ...(summary.couponCode ? { couponCode: summary.couponCode } : {}),
      items: orderItems,
      createdAt: new Date().toISOString(),
    };

    await saveOrderRecord(newOrder);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: sanitizeOrderForClient(newOrder),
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

    if (orderStatus !== undefined && !VALID_ORDER_STATUSES.has(String(orderStatus))) {
      return NextResponse.json({ error: "Geçersiz sipariş durumu." }, { status: 400 });
    }
    if (paymentStatus !== undefined && !VALID_PAYMENT_STATUSES.has(String(paymentStatus))) {
      return NextResponse.json({ error: "Geçersiz ödeme durumu." }, { status: 400 });
    }

    const existing = await findOrderByNumber(orderNumber);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    let updated: Order = {
      ...existing,
      orderStatus: orderStatus ?? existing.orderStatus,
      paymentStatus: paymentStatus ?? existing.paymentStatus,
      trackingNumber: trackingNumber ?? existing.trackingNumber,
    };

    const newlyPaid = updated.paymentStatus === "paid" && existing.paymentStatus !== "paid";
    const newlyShipped = updated.orderStatus === "shipped" && existing.orderStatus !== "shipped";

    if (newlyPaid) {
      updated = await deductStockForOrder(updated);
    }

    await saveOrderRecord(updated);

    if (newlyPaid) {
      await sendOrderConfirmationEmail(updated);
    }
    if (newlyShipped) {
      await sendOrderShippedEmail(updated);
    }

    return NextResponse.json({
      success: true,
      order: sanitizeOrderForClient(updated),
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
