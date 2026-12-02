/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Cloudflare routes the apex domain (missbetyy.com) into the Pages Worker with request.url rewritten to
// misbetyy-butik.pages.dev, while the browser sends Origin: https://missbetyy.com.
const FIRST_PARTY_HTTPS_HOSTS = new Set([
  "missbetyy.com",
  "www.missbetyy.com",
  "misbetyy-butik.pages.dev",
]);

function isFirstPartyCloudflareHost(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return FIRST_PARTY_HTTPS_HOSTS.has(host) || host.endsWith(".misbetyy-butik.pages.dev");
}

function buildAllowedOrigins(requestUrl: URL, extraAllowedOrigins?: readonly string[]): Set<string> {
  const allowed = new Set<string>([requestUrl.origin]);
  if (isFirstPartyCloudflareHost(requestUrl)) {
    allowed.add("https://missbetyy.com");
    allowed.add("https://www.missbetyy.com");
  }
  for (const raw of extraAllowedOrigins ?? []) {
    if (!raw) continue;
    try {
      allowed.add(new URL(raw).origin);
    } catch {
      // Ignore malformed configured origin values.
    }
  }
  return allowed;
}

// Unsafe requests sent by a browser must match the site origin even when no session cookie is attached.
export function isCrossOriginMutation(
  request: Request,
  extraAllowedOrigins?: readonly string[]
): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return true;

  const origin = request.headers.get("origin");
  if (origin) {
    const allowedOrigins = buildAllowedOrigins(new URL(request.url), extraAllowedOrigins);
    return !allowedOrigins.has(origin);
  }

  // Some clients omit Origin on same-origin requests; Fetch Metadata still says whether the request came from this site.
  return Boolean(fetchSite && fetchSite !== "same-origin" && fetchSite !== "none");
}

// Cookie-authenticated mutations must come from this site's own origin. SameSite=strict is the first line of
// defence; this check also covers same-site subdomains and clients that ignore SameSite. Requests without cookies
// (PayTR callbacks, public reads) are not cookie-authenticated and are not affected.
export function isCrossOriginCookieMutation(
  request: Request,
  extraAllowedOrigins?: readonly string[]
): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;
  if (!request.headers.get("cookie")) return false;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return true;

  const origin = request.headers.get("origin");
  if (origin) {
    const allowedOrigins = buildAllowedOrigins(new URL(request.url), extraAllowedOrigins);
    return !allowedOrigins.has(origin);
  }

  // Some clients omit Origin on same-origin requests; Fetch Metadata still says whether the request came from this site.
  return fetchSite !== "same-origin" && fetchSite !== "none";
}
