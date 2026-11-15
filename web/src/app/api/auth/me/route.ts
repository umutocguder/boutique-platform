/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest } from "next/server";
import {
  getAuthService,
  getRequestIp,
  getSessionTokenFromRequest,
  toNextResponse,
} from "@/lib/auth/runtime";

export async function GET(request: NextRequest) {
  const token = getSessionTokenFromRequest(request);
  const result = await getAuthService().me(token);
  return toNextResponse(result);
}

export async function DELETE(request: NextRequest) {
  const token = getSessionTokenFromRequest(request);
  const body = await request.json().catch(() => ({}));
  const ip = getRequestIp(request);
  const result = await getAuthService().deleteAccount(token, {
    password: (body as Record<string, unknown>)?.password,
    ip,
  });
  return toNextResponse(result);
}
