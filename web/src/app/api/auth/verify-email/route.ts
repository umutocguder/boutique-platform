/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthService, getRequestIp, toNextResponse } from "@/lib/auth/runtime";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const ip = getRequestIp(request);
    const result = await getAuthService().verifyEmail({
      email: body.email,
      code: body.code ?? body.otpCode,
      ip,
    });
    return toNextResponse(result);
  } catch {
    return NextResponse.json(
      { success: false, error: "E-posta doğrulama sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
