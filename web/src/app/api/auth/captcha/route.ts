/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextResponse } from "next/server";
import { getAuthService } from "@/lib/auth/runtime";

export async function GET() {
  const challenge = getAuthService().captcha();
  return NextResponse.json(challenge, {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
