/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifySignedSessionToken, SERVER_SECURITY_CONFIG } from "@/lib/crypto-auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Obscurity Defense: If anyone visits public /admin, redirect immediately to home page
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const homeUrl = new URL("/", request.url);
    const response = NextResponse.redirect(homeUrl, 307);
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  }

  // 2. Secret Obfuscated Admin Route Protection
  if (pathname.startsWith(SERVER_SECURITY_CONFIG.obfuscatedAdminPath)) {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    let isAuthenticated = false;

    if (token) {
      const verifyResult = await verifySignedSessionToken(token);
      if (verifyResult.valid) {
        isAuthenticated = true;
      }
    }

    const response = NextResponse.next();
    response.headers.set("X-Admin-Authenticated", isAuthenticated ? "true" : "false");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/admin",
    "/yonetici-masasi-mb2026/:path*",
    "/yonetici-masasi-mb2026",
  ],
};
