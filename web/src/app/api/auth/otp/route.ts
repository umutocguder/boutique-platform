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
    const email = body.email ?? body.identifier;

    if (body.action === "verify") {
      const result = await getAuthService().verifyEmail({
        email,
        code: body.code ?? body.otpCode,
        ip,
      });
      return toNextResponse(result);
    }

    const purpose = body.purpose === "verify_email" ? "verify_email" : "reset_password";
    const result =
      purpose === "verify_email"
        ? await getAuthService().resendCode({
            email,
            captchaToken: body.captchaToken,
            captchaAnswer: body.captchaAnswer,
            website: body.website,
            ip,
          })
        : await getAuthService().forgotPassword({
            email,
            captchaToken: body.captchaToken,
            captchaAnswer: body.captchaAnswer,
            website: body.website,
            ip,
          });
    return toNextResponse(result, email);
  } catch {
    return NextResponse.json(
      { success: false, error: "Doğrulama servisinde bir hata oluştu." },
      { status: 500 }
    );
  }
}
