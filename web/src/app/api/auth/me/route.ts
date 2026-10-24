/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest } from "next/server";
import { getAuthService, getSessionTokenFromRequest, toNextResponse } from "@/lib/auth/runtime";

export async function GET(request: NextRequest) {
  const token = getSessionTokenFromRequest(request);
  const result = await getAuthService().me(token);
  return toNextResponse(result);
}
