/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { NextRequest } from "next/server";

// Only the Cloudflare edge header is trusted: X-Forwarded-For and X-Real-IP are client-controlled outside Cloudflare.
export function getRequestIp(request: Pick<NextRequest, "headers">): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) {
    return cfIp.trim();
  }
  return "unknown";
}
