/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Cookie-authenticated mutations must come from this site's own origin. SameSite=strict is the first line of
// defence; this check also covers same-site subdomains and clients that ignore SameSite. Requests without cookies
// (PayTR callbacks, public reads) are not cookie-authenticated and are not affected.
export function isCrossOriginCookieMutation(request: Request): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;
  if (!request.headers.get("cookie")) return false;
  const origin = request.headers.get("origin");
  if (origin) return origin !== new URL(request.url).origin;
  // Some clients omit Origin on same-origin requests; Fetch Metadata still says whether the request came from this site.
  const fetchSite = request.headers.get("sec-fetch-site");
  return fetchSite !== "same-origin" && fetchSite !== "none";
}
