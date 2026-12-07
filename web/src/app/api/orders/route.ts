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
import { DISTANCE_SALES_CONSENT_VERSION } from "@/lib/distance-sales-consent";
import {
  getAuthService,
  getRequestIp,
  getSessionTokenFromRequest,
  resolvePiiSecret,
} from "@/lib/auth/runtime";
import { resolveCustomerMasterSecret } from "@/lib/runtime-env";
import { verifyCheckoutTicket } from "@/lib/checkout-ticket";
import { isCheckoutRequestThrottled } from "@/lib/checkout-request";
import {
  applyAdminOrderUpdate,
  applyStockReservationsToCatalog,
  countCouponRedemptions,
  deductStockForOrder,
  findOrderByNumber,
  hasCustomerPreviousPaidOrders,
  insertNewOrderRecord,
  loadActiveStockReservations,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
  loadOrdersForCustomer,
  loadOrdersPage,
  releaseCheckoutHold,
  reserveCheckoutHold,
  restockOrderItems,
} from "@/lib/order-store";
import type { OrdersPageQuery } from "@/lib/order-store";
import { sendOrderConfirmationEmail, sendOrderShippedEmail } from "@/lib/order-mailer";
import { normalizeEmail } from "@/lib/auth/service";
import { findOverlongOrderField } from "@/lib/personal-data-guards";

const UNAUTHORIZED_RESPONSE = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

function sanitizeOrderForClient(order: Order): Order {
  const { encryptedIdentityNumber: _encrypted, ...rest } = order;
  return rest;
}

// Order bodies carry customer personal data, so shared caches must not keep them.
const PERSONAL_DATA_HEADERS = { "Cache-Control": "no-store, private" };

const VALID_ORDER_STATUSES = new Set(["received", "preparing", "shipped", "delivered", "cancelled"]);
const VALID_PAYMENT_STATUSES = new Set(["pending", "paid", "failed", "refunded"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const verifyOrderNumber = searchParams.get("verifyOrderNumber");

  // Unauthenticated check for PayTR return redirects: only the payment status, no order details.
  if (verifyOrderNumber) {
    if (await isCheckoutRequestThrottled("order-verify", getRequestIp(request), 60, 600)) {
      return NextResponse.json({ error: "Çok fazla istek yapıldı. Lütfen daha sonra tekrar deneyin." }, { status: 429 });
    }
    const order = await findOrderByNumber(verifyOrderNumber);
    if (!order) {
      return NextResponse.json({ exists: false, error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ exists: true, paymentStatus: order.paymentStatus }, { headers: PERSONAL_DATA_HEADERS });
  }

  const isAdmin = await isAdminRequest(request);

  if (!isAdmin) {
    const token = getSessionTokenFromRequest(request);
    const meResult = await getAuthService().me(token);
    const customer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;

    if (!customer) {
      return UNAUTHORIZED_RESPONSE();
    }

    const customerOrders = await loadOrdersForCustomer(customer.id);
    return NextResponse.json(
      { orders: customerOrders.map(sanitizeOrderForClient) },
      { headers: PERSONAL_DATA_HEADERS }
    );
  }

  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = await findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order: sanitizeOrderForClient(order) }, { headers: PERSONAL_DATA_HEADERS });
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

  return NextResponse.json(
    {
      orders: result.orders.map(sanitizeOrderForClient),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: Math.max(1, Math.ceil(result.total / result.limit)),
      hasMore: result.hasMore,
    },
    { headers: PERSONAL_DATA_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  try {
    if (await isCheckoutRequestThrottled("order-create", getRequestIp(request), 20, 600)) {
      return NextResponse.json(
        { error: "Çok fazla sipariş denemesi yapıldı. Lütfen daha sonra tekrar deneyin." },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Geçersiz sipariş verisi." }, { status: 400 });
    }
    const {
      customerName,
      customerEmail,
      customerPhone,
      identityNumber,
      shippingAddress,
      shippingCity,
      shippingDistrict,
      shippingPostalCode,
      billingContactName,
      billingAddress,
      billingCity,
      billingDistrict,
      notes,
      couponCode,
      items,
    } = body;

    const cleanName = typeof customerName === "string" ? customerName.trim() : "";
    const cleanPhone = typeof customerPhone === "string" ? customerPhone.trim() : "";
    const cleanAddress = typeof shippingAddress === "string" ? shippingAddress.trim() : "";
    if (!cleanName || !cleanPhone || !cleanAddress || !Array.isArray(items) || items.length === 0 || items.length > 50) {
      return NextResponse.json(
        { error: "Lütfen zorunlu alanları (Ad Soyad, Telefon, Adres, Ürünler) eksiksiz doldurunuz." },
        { status: 400 }
      );
    }

    if (!/^[0-9+\s()-]{10,20}$/.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00)." },
        { status: 400 }
      );
    }

    const overlongField = findOverlongOrderField({
      customerName: cleanName,
      customerPhone: cleanPhone,
      shippingAddress: cleanAddress,
      shippingCity,
      shippingDistrict,
      shippingPostalCode,
      billingContactName,
      billingAddress,
      billingCity,
      billingDistrict,
      notes,
    });
    if (overlongField) {
      return NextResponse.json(
        { error: "Girilen bilgilerden biri izin verilen uzunluğu aşıyor." },
        { status: 400 }
      );
    }

    // Explicit acceptance per order is required; the server stamps the time and text version, not the client.
    if (body.consent?.accepted !== true) {
      return NextResponse.json(
        { error: "Lütfen Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme Formunu onaylayınız." },
        { status: 400 }
      );
    }

    // A verified session decides the account. A body email is only used for guest orders, which never join an account.
    let sessionCustomer: CustomerUser | null = null;
    try {
      const token = getSessionTokenFromRequest(request);
      if (token) {
        const meResult = await getAuthService().me(token);
        sessionCustomer = meResult.status === 200 ? (meResult.body.customer as CustomerUser | null) : null;
      }
    } catch {}

    let resolvedCustomerEmail = sessionCustomer?.email || "";
    if (!sessionCustomer && customerEmail) {
      resolvedCustomerEmail = normalizeEmail(customerEmail) || "";
      if (!resolvedCustomerEmail) {
        return NextResponse.json({ error: "Lütfen geçerli bir e-posta adresi giriniz." }, { status: 400 });
      }
    }

    const hasCheckoutTicket = typeof body.checkoutTicket === "string" && body.checkoutTicket.trim().length > 0;
    const verifiedTicket = hasCheckoutTicket
      ? verifyCheckoutTicket(body.checkoutTicket, resolveCustomerMasterSecret())
      : null;
    if (hasCheckoutTicket && !verifiedTicket) {
      return NextResponse.json(
        { error: "Ödeme oturumu süresi dolmuş veya geçersiz. Lütfen tekrar deneyin." },
        { status: 400 }
      );
    }

    // 96 random bits, so generated order numbers cannot be enumerated.
    const randomHex = crypto.randomBytes(12).toString("hex").toUpperCase();
    const orderNumber = verifiedTicket ? verifiedTicket.orderNumber : `MB-2026-${randomHex}`;

    const couponCodeInput = typeof couponCode === "string" ? couponCode.trim() : "";
    const [rawCatalog, activeReservations, settings, hasPreviousOrders, couponUsage] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadActiveStockReservations(verifiedTicket ? orderNumber : undefined),
      loadCurrentSettings(),
      hasCustomerPreviousPaidOrders(resolvedCustomerEmail, cleanPhone),
      countCouponRedemptions(couponCodeInput, {
        customerId: sessionCustomer?.id,
        email: resolvedCustomerEmail,
        phone: cleanPhone,
        excludeOrderNumber: verifiedTicket ? orderNumber : undefined,
      }),
    ]);
    const currentCatalog = applyStockReservationsToCatalog(rawCatalog, activeReservations);

    const cartValidation = verifyCartPrices(items, currentCatalog, {
      couponCode: couponCodeInput || undefined,
      coupons: settings.coupons,
      hasPreviousOrders,
      couponUsage,
      freeShippingThreshold: settings.freeShippingThreshold,
      shippingFee: settings.shippingFee,
    });

    if (!cartValidation.valid || !cartValidation.summary) {
      return NextResponse.json(
        { error: cartValidation.error || "Sepet tutarı doğrulanamadı." },
        { status: 400 }
      );
    }

    const { summary } = cartValidation;
    if (
      verifiedTicket &&
      (Math.round(summary.totalAmount * 100) !== verifiedTicket.totalKurus ||
        (summary.couponCode || "").toUpperCase() !== verifiedTicket.couponCode.toUpperCase())
    ) {
      return NextResponse.json(
        { error: "Sepet tutarı veya kupon ödeme oturumu ile eşleşmiyor. Lütfen sayfayı yenileyip tekrar deneyin." },
        { status: 409 }
      );
    }

    const duplicate = await findOrderByNumber(orderNumber);
    if (duplicate) {
      return NextResponse.json(
        { error: "Bu sipariş numarası zaten mevcut. Lütfen tekrar deneyiniz." },
        { status: 409 }
      );
    }

    const matchedCoupon = summary.couponCode
      ? (settings.coupons || []).find(
          (c) => c.code.trim().toUpperCase() === summary.couponCode!.toUpperCase()
        )
      : undefined;
    const holdResult = await reserveCheckoutHold({
      orderNumber,
      items: summary.items,
      catalog: rawCatalog,
      coupon: matchedCoupon,
      customerId: sessionCustomer?.id,
      email: resolvedCustomerEmail,
      phone: cleanPhone,
    });
    if (!holdResult.ok) {
      return NextResponse.json({ error: holdResult.error }, { status: 409 });
    }

    // Public creation is card-only: an unpaid bank transfer or cash order could otherwise look received to the owner.
    const normalizedPaymentMethod: PaymentMethod = "credit_card";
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

    // A masked TCKN (from the account page) is not a real value, so it is not stored.
    const cleanIdentityNumber =
      typeof identityNumber === "string" && !identityNumber.includes("*")
        ? identityNumber.replace(/\D/g, "").slice(0, 11)
        : "";
    const encryptedIdentityNumber = cleanIdentityNumber
      ? encryptSensitiveField(cleanIdentityNumber, resolvePiiSecret())
      : undefined;

    // The invoice address is stored only when the customer entered a separate one at checkout.
    const cleanBillingAddress = typeof billingAddress === "string" ? billingAddress.trim() : "";
    const billingFields = cleanBillingAddress
      ? {
          billingContactName: String(billingContactName || "").trim(),
          billingAddress: cleanBillingAddress,
          billingCity: String(billingCity || "").trim(),
          billingDistrict: String(billingDistrict || "").trim(),
        }
      : {};

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: "b_misbetyy",
      ...(sessionCustomer ? { customerId: sessionCustomer.id } : {}),
      customerName: cleanName,
      customerEmail: resolvedCustomerEmail,
      customerPhone: cleanPhone,
      ...(encryptedIdentityNumber ? { encryptedIdentityNumber } : {}),
      shippingAddress: cleanAddress,
      shippingCity: shippingCity ? String(shippingCity).trim() : "Konya",
      shippingDistrict: shippingDistrict ? String(shippingDistrict).trim() : "Karatay",
      shippingPostalCode: shippingPostalCode ? String(shippingPostalCode).trim() : "",
      ...billingFields,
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
      consentAcceptedAt: new Date().toISOString(),
      consentDocVersion: DISTANCE_SALES_CONSENT_VERSION,
    };

    try {
      await insertNewOrderRecord(newOrder);
    } catch (insertError) {
      if (insertError instanceof Error && insertError.message === "DUPLICATE_ORDER_NUMBER") {
        return NextResponse.json(
          { error: "Bu sipariş numarası zaten mevcut. Lütfen tekrar deneyiniz." },
          { status: 409 }
        );
      }
      await releaseCheckoutHold(orderNumber).catch(() => {});
      throw insertError;
    }

    return NextResponse.json(
      {
        success: true,
        message: "Order placed successfully",
        order: sanitizeOrderForClient(newOrder),
      },
      { headers: PERSONAL_DATA_HEADERS }
    );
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

    if (paymentStatus !== undefined) {
      if (existing.paymentStatus === "refunded" && paymentStatus !== "refunded") {
        return NextResponse.json({ error: "İade edilmiş siparişin ödeme durumu değiştirilemez." }, { status: 409 });
      }
      if (existing.paymentStatus === "paid" && paymentStatus === "pending") {
        return NextResponse.json({ error: "Ödenmiş sipariş beklemeye geri alınamaz." }, { status: 409 });
      }
      if (paymentStatus === "refunded" && existing.paymentStatus !== "refunded") {
        return NextResponse.json(
          { error: "İade durumu yalnızca PayTR İade işlemi üzerinden güncellenebilir." },
          { status: 400 }
        );
      }
    }

    let updated: Order = {
      ...existing,
      orderStatus: orderStatus ?? existing.orderStatus,
      paymentStatus: paymentStatus ?? existing.paymentStatus,
      trackingNumber: trackingNumber ?? existing.trackingNumber,
    };

    const newlyPaid = updated.paymentStatus === "paid" && existing.paymentStatus !== "paid";
    const newlyShipped = updated.orderStatus === "shipped" && existing.orderStatus !== "shipped";
    const newlyDelivered = updated.orderStatus === "delivered" && existing.orderStatus !== "delivered";
    // A cancelled order that had its stock deducted gives the units back. The flag is cleared in the same save.
    const restockOnCancel =
      updated.orderStatus === "cancelled" && existing.orderStatus !== "cancelled" && Boolean(existing.stockDeducted);

    if (newlyPaid && updated.orderStatus !== "cancelled") {
      updated = await deductStockForOrder(updated);
    }
    if (newlyDelivered && !updated.deliveredAt) {
      updated = { ...updated, deliveredAt: new Date().toISOString() };
    }
    if (restockOnCancel) {
      updated = { ...updated, stockDeducted: false };
    }

    // Writes only the admin's columns, and the payment status only if it has not changed since it was read.
    const saved = await applyAdminOrderUpdate(updated, existing.paymentStatus, restockOnCancel);
    if (!saved) {
      return NextResponse.json(
        { error: "Ödeme durumu bu sırada değişti. Lütfen sayfayı yenileyip tekrar deneyin." },
        { status: 409 }
      );
    }
    if (restockOnCancel) {
      await restockOrderItems(existing);
    }

    if (newlyPaid) {
      await sendOrderConfirmationEmail(updated);
    }
    if (newlyShipped) {
      await sendOrderShippedEmail(updated);
    }

    return NextResponse.json(
      {
        success: true,
        order: sanitizeOrderForClient(updated),
      },
      { headers: PERSONAL_DATA_HEADERS }
    );
  } catch {
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
