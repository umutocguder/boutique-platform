/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthService, getSessionTokenFromRequest, toNextResponse } from "@/lib/auth/runtime";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = getSessionTokenFromRequest(request);
    const result = await getAuthService().saveAddress(token, body);
    return toNextResponse(result);
  } catch {
    return NextResponse.json(
      { success: false, error: "Adres kaydedilirken bir hata oluştu." },
      { status: 500 }
    );
  }
}
