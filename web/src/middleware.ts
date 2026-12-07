/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifySignedSessionToken, SERVER_SECURITY_CONFIG } from "@/lib/crypto-auth";
import { isCrossOriginCookieMutation, isCrossOriginMutation } from "@/lib/request-origin";

export async function middleware(request: NextRequest) {
  let decodedPathname = request.nextUrl.pathname;
  try {
    decodedPathname = decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }
  const pathname = decodedPathname.replace(/\/{2,}/g, "/");
  const lowerPath = pathname.toLowerCase();

  // Cross-origin CSRF protection for Node.js runtime deployments matching CF Worker behavior
  if (lowerPath.startsWith("/api/") && lowerPath !== "/api/payment/callback") {
    const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const extraAllowedOrigins = configuredSiteUrl ? [configuredSiteUrl] : undefined;
    if (
      isCrossOriginMutation(request, extraAllowedOrigins) ||
      isCrossOriginCookieMutation(request, extraAllowedOrigins)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }

  // 1. Obscurity Defense: If anyone visits public /admin, redirect immediately to home page
  if (lowerPath === "/admin" || lowerPath.startsWith("/admin/")) {
    const homeUrl = new URL("/", request.url);
    const response = NextResponse.redirect(homeUrl, 307);
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  }

  // 2. Secret Obfuscated Admin Route Protection
  if (lowerPath.startsWith(SERVER_SECURITY_CONFIG.obfuscatedAdminPath)) {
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
    "/api/:path*",
    "/admin/:path*",
    "/admin",
    "/yonetici-masasi-mb2026/:path*",
    "/yonetici-masasi-mb2026",
  ],
};
