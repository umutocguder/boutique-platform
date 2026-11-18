/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextResponse } from "next/server";
import { getAuthService } from "@/lib/auth/runtime";
import { isProductionEnvironment } from "@/lib/runtime-env";

export async function GET() {
  // Math challenge is a dev/test helper only; production accepts Turnstile tokens.
  if (isProductionEnvironment()) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  const challenge = getAuthService().captcha();
  return NextResponse.json(challenge, {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
