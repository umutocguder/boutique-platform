/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { confirmAdminPasswordReset, requestAdminPasswordReset } from "@/lib/auth/admin-auth-service";
import { getRequestIp } from "@/lib/auth/runtime";

// No admin cookie is involved, so the cross-origin mutation check is the only guard; the worker router still applies it.
export async function POST(request: NextRequest) {
  let body: { step?: unknown; email?: unknown; code?: unknown; newPassword?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400 });
  }
  // A JSON null or scalar body would otherwise throw on property access.
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const ip = getRequestIp(request);
  const result =
    body.step === "confirm"
      ? await confirmAdminPasswordReset({ email: body.email, code: body.code, newPassword: body.newPassword, ip })
      : await requestAdminPasswordReset({ email: body.email, ip });

  return NextResponse.json(result.body, { status: result.status, headers: result.headers });
}
