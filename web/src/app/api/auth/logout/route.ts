/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest } from "next/server";
import { getAuthService, getRequestIp, getSessionTokenFromRequest, toNextResponse } from "@/lib/auth/runtime";

export async function POST(request: NextRequest) {
  const token = getSessionTokenFromRequest(request);
  const ip = getRequestIp(request);
  const result = await getAuthService().logout(token, ip);
  return toNextResponse(result);
}
