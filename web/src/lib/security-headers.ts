/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Shared by next.config.ts (next start, dev) and the Cloudflare Worker that serves the static export.
// Origins: Turnstile (challenges.cloudflare.com), PayTR iframe and resizer (paytr.com), Google Fonts.
export function buildContentSecurityPolicy(
  pathname: string = "/",
  scriptHashes?: readonly string[]
): string {
  const isAdminPath = pathname.startsWith("/yonetici-masasi-mb2026") || pathname.startsWith("/admin");
  const isCheckoutPath =
    pathname === "/checkout" ||
    pathname === "/checkout.html" ||
    pathname.startsWith("/checkout/") ||
    /^\/store\/[^/]+\/checkout(?:\.html)?$/.test(pathname);
  const scriptSrc =
    scriptHashes && scriptHashes.length > 0
      ? `script-src 'self' ${scriptHashes.join(" ")} https://challenges.cloudflare.com https://www.paytr.com https://static.cloudflareinsights.com`
      : "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.paytr.com https://static.cloudflareinsights.com";

  // PayTR iFrame redirects the payment frame to issuing banks' 3D Secure ACS hosts and returns to missbetyy.com.
  const frameSrc = isCheckoutPath
    ? "frame-src 'self' https:"
    : "frame-src https://challenges.cloudflare.com https://www.paytr.com";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    // Admins paste product image URLs from arbitrary https hosts, so images stay open to https.
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com",
    frameSrc,
    isAdminPath ? "frame-ancestors 'none'" : "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

export const CONTENT_SECURITY_POLICY = buildContentSecurityPolicy("/");

export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(self)";

// Used by the Cloudflare Worker for every response, including static assets served from the export.
export function applySecurityHeaders(
  response: Response,
  pathname: string,
  scriptHashes?: readonly string[]
): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("X-XSS-Protection", "1; mode=block");
  headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  // Keep a route's own CSP (the media route serves images with a sandboxed `default-src 'none'`).
  if (!headers.has("Content-Security-Policy")) {
    headers.set("Content-Security-Policy", buildContentSecurityPolicy(pathname, scriptHashes));
  }

  if (pathname.startsWith("/yonetici-masasi-mb2026") || pathname.startsWith("/admin")) {
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    headers.set("X-Frame-Options", "DENY");
  } else if (!headers.has("X-Frame-Options")) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
