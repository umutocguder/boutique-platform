/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEnv, isProductionEnvironment, resolveCustomerMasterSecret } from "@/lib/runtime-env";
import {
  buildPaytrBasketBase64,
  formatPaytrMerchantOid,
  isPaytrConfigured,
  requestPaytrIframeToken,
  verifyCartPrices,
} from "@/lib/payment-service";
import {
  applyStockReservationsToCatalog,
  countCouponRedemptions,
  findOrderByNumber,
  hasCustomerPreviousPaidOrders,
  loadActiveStockReservations,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
  releaseCheckoutHold,
  reserveCheckoutHold,
} from "@/lib/order-store";
import { createCheckoutTicket, verifyCheckoutTicket } from "@/lib/checkout-ticket";
import { getRequestIp } from "@/lib/auth/runtime";
import { normalizeEmail } from "@/lib/auth/service";
import { isCheckoutRequestThrottled } from "@/lib/checkout-request";
import { resolveCheckoutCustomer } from "@/lib/checkout-identity";
import { findOverlongOrderField } from "@/lib/personal-data-guards";

export async function POST(request: NextRequest) {
  try {
    if (await isCheckoutRequestThrottled("payment-token", getRequestIp(request), 20, 600)) {
      return NextResponse.json(
        { success: false, error: "Çok fazla ödeme denemesi yapıldı. Lütfen daha sonra tekrar deneyin." },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Geçersiz ödeme isteği." }, { status: 400 });
    }
    const {
      items,
      email,
      fullName,
      phone,
      address,
      city,
      district,
      postalCode,
      notes,
      couponCode,
    } = body as Record<string, unknown>;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return NextResponse.json({ success: false, error: "Sepette geçerli ürün bulunamadı." }, { status: 400 });
    }

    // A verified session decides the email. The body email is only used for guest checkout.
    const customer = await resolveCheckoutCustomer(request);
    const resolvedEmail = customer?.email || (normalizeEmail(email) ?? "");
    const contactName = typeof fullName === "string" ? fullName.trim() : "";
    const contactPhone = typeof phone === "string" ? phone.trim() : "";
    const contactAddress = [address, district, city]
      .map((part) => (typeof part === "string" ? part.trim() : ""))
      .filter(Boolean)
      .join(", ");

    // PayTR and its fraud checks get only what the customer entered, so missing contact details are an error.
    if (!resolvedEmail) {
      return NextResponse.json({ success: false, error: "Lütfen geçerli bir e-posta adresi giriniz." }, { status: 400 });
    }
    if (!contactName) {
      return NextResponse.json({ success: false, error: "Ad Soyad bilgisi gereklidir." }, { status: 400 });
    }
    if (!contactPhone || !/^[0-9+\s()-]{10,20}$/.test(contactPhone)) {
      return NextResponse.json({ success: false, error: "Lütfen geçerli bir telefon numarası giriniz." }, { status: 400 });
    }
    if (typeof address !== "string" || !address.trim() || !contactAddress) {
      return NextResponse.json({ success: false, error: "Teslimat adresi gereklidir." }, { status: 400 });
    }

    // Same limits as POST /api/orders, checked before PayTR is called so the customer sees the error early.
    const billing = body.billingAddress && typeof body.billingAddress === "object"
      ? (body.billingAddress as Record<string, unknown>)
      : {};
    const overlongField = findOverlongOrderField({
      customerName: contactName,
      customerPhone: contactPhone,
      shippingAddress: address,
      shippingCity: city,
      shippingDistrict: district,
      shippingPostalCode: postalCode,
      billingContactName: billing.contactName,
      billingAddress: billing.address,
      billingCity: billing.city,
      billingDistrict: billing.district,
      notes,
    });
    if (overlongField) {
      return NextResponse.json(
        { success: false, error: "Girilen bilgilerden biri izin verilen uzunluğu aşıyor." },
        { status: 400 }
      );
    }

    // Always server-generated: a client-chosen id could attach a payment to someone else's pending order.
    const displayOrderNumber = `MB-2026-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;

    const existingOrder = await findOrderByNumber(displayOrderNumber);
    if (
      existingOrder &&
      (existingOrder.paymentStatus === "paid" || existingOrder.paymentStatus === "refunded")
    ) {
      return NextResponse.json(
        { success: false, error: "Bu sipariş numarası ile ödeme zaten tamamlanmıştır." },
        { status: 409 }
      );
    }

    const normalizedCouponCode = typeof couponCode === "string" ? couponCode.trim() : "";
    const [rawCatalog, activeReservations, settings, hasPreviousOrders, couponUsage] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadActiveStockReservations(displayOrderNumber),
      loadCurrentSettings(),
      hasCustomerPreviousPaidOrders(resolvedEmail, contactPhone),
      countCouponRedemptions(normalizedCouponCode, {
        customerId: customer?.id,
        email: resolvedEmail,
        phone: contactPhone,
        excludeOrderNumber: displayOrderNumber,
      }),
    ]);
    const catalog = applyStockReservationsToCatalog(rawCatalog, activeReservations);

    const validation = verifyCartPrices(items, catalog, {
      couponCode: normalizedCouponCode || undefined,
      coupons: settings.coupons,
      hasPreviousOrders,
      couponUsage,
      freeShippingThreshold: settings.freeShippingThreshold,
      shippingFee: settings.shippingFee,
    });
    if (!validation.valid || !validation.summary) {
      return NextResponse.json(
        { success: false, error: validation.error || "Sepet doğrulanamadı." },
        { status: 400 }
      );
    }
    if (validation.summary.totalAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "Ödeme tutarı 0 ₺'den büyük olmalıdır." },
        { status: 400 }
      );
    }

    const matchedCoupon = validation.summary.couponCode
      ? (settings.coupons || []).find(
          (c) => c.code.trim().toUpperCase() === validation.summary!.couponCode!.toUpperCase()
        )
      : undefined;

    const safeMerchantOid = formatPaytrMerchantOid(displayOrderNumber);
    const userIp = getRequestIp(request);

    const paymentAmountKurus = Math.round(validation.summary.totalAmount * 100);
    const userBasketBase64 = buildPaytrBasketBase64(validation.summary);
    const checkoutTicket = createCheckoutTicket(
      {
        orderNumber: displayOrderNumber,
        totalKurus: paymentAmountKurus,
        couponCode: validation.summary.couponCode || "",
      },
      resolveCustomerMasterSecret()
    );

    // 1. LIVE / SANDBOX PAYTR IFRAME API (Step 1: get-token)
    if (isPaytrConfigured()) {
      const holdResult = await reserveCheckoutHold({
        orderNumber: displayOrderNumber,
        items: validation.summary.items,
        catalog: rawCatalog,
        coupon: matchedCoupon,
        customerId: customer?.id,
        email: resolvedEmail,
        phone: contactPhone,
      });
      if (!holdResult.ok) {
        return NextResponse.json(
          { success: false, error: holdResult.error },
          { status: 409 }
        );
      }

      const baseUrl = (getEnv("NEXT_PUBLIC_SITE_URL") || "https://missbetyy.com").replace(/\/+$/, "");
      const merchantOkUrl = `${baseUrl}/checkout?orderNumber=${encodeURIComponent(displayOrderNumber)}&paymentStatus=paid`;
      const merchantFailUrl = `${baseUrl}/checkout?orderNumber=${encodeURIComponent(displayOrderNumber)}&paymentStatus=failed`;

      const paytrResult = await requestPaytrIframeToken({
        orderNumber: displayOrderNumber,
        userIp,
        customerName: contactName || "Misafir Müşteri",
        customerEmail: resolvedEmail,
        customerPhone: contactPhone,
        customerAddress: contactAddress,
        summary: validation.summary,
        merchantOkUrl,
        merchantFailUrl,
        noInstallment: 0,
        maxInstallment: 12,
        currency: "TL",
      });

      if (paytrResult.success && paytrResult.token) {
        return NextResponse.json({
          success: true,
          mode: "paytr_iframe",
          orderNumber: displayOrderNumber,
          checkoutTicket,
          token: paytrResult.token,
          iframeUrl: paytrResult.iframeUrl,
          merchantOid: paytrResult.merchantOid || safeMerchantOid,
          paymentAmountKurus,
          totalAmount: validation.summary.totalAmount,
          userBasketBase64,
        });
      }

      await releaseCheckoutHold(displayOrderNumber);
      // Raw PayTR error text stays in server logs; the customer gets a fixed message.
      console.error("[payment/token] PayTR get-token failed:", paytrResult.error || "unknown");

      return NextResponse.json(
        { success: false, error: "PayTR ödeme oturumu başlatılamadı. Lütfen daha sonra tekrar deneyin." },
        { status: 502 }
      );
    }

    // 2. SIMULATION: local development only, and only when ENABLE_SIMULATED_PAYMENT=1 is set explicitly.
    // Production never reaches this branch, so a misdetected environment cannot show a payment-free success.
    if (!isProductionEnvironment() && getEnv("ENABLE_SIMULATED_PAYMENT") === "1") {
      return NextResponse.json({
        success: true,
        mode: "3d_simulation",
        orderNumber: displayOrderNumber,
        checkoutTicket,
        merchantOid: safeMerchantOid,
        paymentAmountKurus,
        totalAmount: validation.summary.totalAmount,
        userBasketBase64,
      });
    }

    return NextResponse.json(
      { success: false, error: "Ödeme altyapısı (PayTR) yapılandırılmamış." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "PayTR ödeme oturumu başlatılamadı." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({} as { checkoutTicket?: unknown }));
    const ticket = verifyCheckoutTicket(body?.checkoutTicket, resolveCustomerMasterSecret());
    if (!ticket) {
      return NextResponse.json({ success: false, error: "Geçersiz ödeme bileti." }, { status: 400 });
    }
    const existing = await findOrderByNumber(ticket.orderNumber);
    if (existing && (existing.paymentStatus === "paid" || existing.paymentStatus === "refunded")) {
      return NextResponse.json({ success: false, error: "Tamamlanmış sipariş kilidi kaldırılamaz." }, { status: 409 });
    }
    await releaseCheckoutHold(ticket.orderNumber, true);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: "Rezervasyon iptal edilemedi." }, { status: 500 });
  }
}
