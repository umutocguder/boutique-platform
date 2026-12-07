/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyCartPrices } from "@/lib/payment-service";
import {
  applyStockReservationsToCatalog,
  countCouponRedemptions,
  hasCustomerPreviousPaidOrders,
  loadActiveStockReservations,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
} from "@/lib/order-store";
import { getRequestIp } from "@/lib/auth/runtime";
import { isCheckoutRequestThrottled } from "@/lib/checkout-request";
import { resolveCheckoutCustomer } from "@/lib/checkout-identity";
import type { CartItem } from "@/types";

export async function POST(req: NextRequest) {
  try {
    if (await isCheckoutRequestThrottled("coupon-validate", getRequestIp(req), 30, 300)) {
      return NextResponse.json(
        { valid: false, error: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const items = body?.items as CartItem[];
    const couponCode = String(body?.couponCode || "").trim();
    const phone = String(body?.phone || "").trim();

    if (!couponCode) {
      return NextResponse.json(
        { valid: false, error: "Lütfen bir kupon kodu giriniz." },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { valid: false, error: "Kupon uygulamak için sepetinizde ürün olmalıdır." },
        { status: 400 }
      );
    }

    // A verified session decides the identity used for first-order and per-customer limits.
    // Guest identity is typed by the visitor, so those limits are not evaluated here (no order-history oracle).
    const customer = await resolveCheckoutCustomer(req);
    const email = customer?.email || "";
    const identityVerified = Boolean(customer);

    const [rawCatalog, activeReservations, settings, hasPreviousOrders, couponUsage] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadActiveStockReservations(),
      loadCurrentSettings(),
      identityVerified ? hasCustomerPreviousPaidOrders(email, phone) : Promise.resolve(false),
      countCouponRedemptions(couponCode, {
        customerId: customer?.id,
        email,
        phone: identityVerified ? phone : undefined,
      }),
    ]);
    const catalog = applyStockReservationsToCatalog(rawCatalog, activeReservations);

    const verification = verifyCartPrices(items, catalog, {
      couponCode,
      coupons: settings.coupons,
      hasPreviousOrders,
      couponUsage,
      freeShippingThreshold: settings.freeShippingThreshold,
      shippingFee: settings.shippingFee,
    });

    if (!verification.valid || !verification.summary) {
      return NextResponse.json(
        { valid: false, error: verification.error || "Kupon uygulanamadı." },
        { status: 400 }
      );
    }

    const matchedCoupon = (settings.coupons || []).find(
      (c) => c.code.trim().toUpperCase() === couponCode.toUpperCase()
    );

    return NextResponse.json({
      valid: true,
      couponCode: verification.summary.couponCode,
      description: matchedCoupon?.description || "",
      discountAmount: verification.summary.discountAmount,
      subtotal: verification.summary.subtotal,
      discountedSubtotal: verification.summary.discountedSubtotal,
      shippingFee: verification.summary.shippingFee,
      totalAmount: verification.summary.totalAmount,
      isFreeShipping: verification.summary.isFreeShipping,
    });
  } catch {
    return NextResponse.json({ valid: false, error: "Kupon doğrulanamadı." }, { status: 500 });
  }
}
