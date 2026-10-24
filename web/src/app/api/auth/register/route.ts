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
    const result = await getAuthService().register({
      fullName: body.fullName,
      email: body.email,
      password: body.password,
      passwordConfirm: body.passwordConfirm,
      captchaToken: body.captchaToken,
      captchaAnswer: body.captchaAnswer,
      website: body.website,
      ip,
    });
    return toNextResponse(result, body.email);
  } catch {
    return NextResponse.json(
      { success: false, error: "Kayıt işlemi sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
