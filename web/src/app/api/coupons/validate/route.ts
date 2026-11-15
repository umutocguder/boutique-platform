/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyCartPrices } from "@/lib/payment-service";
import {
  hasCustomerPreviousPaidOrders,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
} from "@/lib/order-store";
import { getAuthService, getSessionTokenFromRequest } from "@/lib/auth/runtime";
import type { CartItem } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const items = body?.items as CartItem[];
    const couponCode = String(body?.couponCode || "").trim();
    let email = String(body?.email || "").trim();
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

    if (!email) {
      const token = getSessionTokenFromRequest(req);
      if (token) {
        const meResult = await getAuthService().me(token);
        const customer = meResult.body?.customer as { email?: string } | undefined;
        if (customer?.email) {
          email = customer.email;
        }
      }
    }

    const [catalog, settings, hasPreviousOrders] = await Promise.all([
      loadCurrentProductsCatalog(),
      loadCurrentSettings(),
      hasCustomerPreviousPaidOrders(email, phone),
    ]);

    const verification = verifyCartPrices(items, catalog, {
      couponCode,
      coupons: settings.coupons,
      hasPreviousOrders,
      freeShippingThreshold: settings.freeShippingThreshold,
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Kupon doğrulanamadı";
    return NextResponse.json({ valid: false, error: message }, { status: 500 });
  }
}
