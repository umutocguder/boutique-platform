/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  verifyCustomerSessionToken,
  findCustomerById,
  toSafeCustomerUser,
} from "@/lib/customer-service";

export async function GET(request: NextRequest) {
  // Check cookie or authorization header
  let token = request.cookies.get("mb_customer_session")?.value;
  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }
  }

  if (!token) {
    return NextResponse.json({ authenticated: false, customer: null }, { status: 401 });
  }

  const payload = verifyCustomerSessionToken(token);
  if (!payload) {
    return NextResponse.json({ authenticated: false, customer: null, error: "Oturum süresi dolmuş veya geçersiz." }, { status: 401 });
  }

  const customer = findCustomerById(payload.customerId);
  if (!customer) {
    return NextResponse.json({ authenticated: false, customer: null, error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  return NextResponse.json({
    authenticated: true,
    customer: toSafeCustomerUser(customer),
  });
}
