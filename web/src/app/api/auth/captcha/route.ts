/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextResponse } from "next/server";
import { isInternalCaptchaChallengeRouteEnabled } from "@/lib/auth/human-check";
import { getAuthService } from "@/lib/auth/runtime";

export async function GET() {
  // Math challenge stays disabled in production unless self-hosted internal CAPTCHA mode is explicitly enabled.
  if (!isInternalCaptchaChallengeRouteEnabled()) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  const challenge = getAuthService().captcha();
  return NextResponse.json(challenge, {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
