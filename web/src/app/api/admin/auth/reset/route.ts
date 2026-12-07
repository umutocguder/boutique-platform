/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { confirmAdminPasswordReset, requestAdminPasswordReset } from "@/lib/auth/admin-auth-service";
import { getRequestIp } from "@/lib/auth/runtime";
import { isCaptchaBypassAllowed, isTurnstileConfigured, verifyTurnstile } from "@/lib/auth/turnstile";
import { isProductionEnvironment } from "@/lib/runtime-env";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

// No admin cookie is involved, so the cross-origin mutation check and Turnstile guard this endpoint.
export async function POST(request: NextRequest) {
  let body: { step?: unknown; email?: unknown; code?: unknown; newPassword?: unknown; captchaToken?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }
  // A JSON null or scalar body would otherwise throw on property access.
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const ip = getRequestIp(request);
  if (body.step !== "confirm" && (isProductionEnvironment() || isTurnstileConfigured()) && !isCaptchaBypassAllowed()) {
    const captchaOk = await verifyTurnstile(body.captchaToken, "admin_reset", ip);
    if (!captchaOk) {
      return NextResponse.json(
        {
          success: false,
          captchaRequired: true,
          error: "Güvenlik doğrulaması tamamlanamadı. Lütfen doğrulama kutucuğunu işaretleyiniz.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const result =
    body.step === "confirm"
      ? await confirmAdminPasswordReset({ email: body.email, code: body.code, newPassword: body.newPassword, ip })
      : await requestAdminPasswordReset({ email: body.email, ip });

  return NextResponse.json(result.body, { status: result.status, headers: { ...result.headers, ...NO_STORE_HEADERS } });
}
