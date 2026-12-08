/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTENT_SECURITY_POLICY,
  PERMISSIONS_POLICY,
  applySecurityHeaders,
} from "../src/lib/security-headers.ts";

function directive(policy: string, name: string): string {
  return policy.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? "";
}

test("CSP has no eval, blocks plugins and allows only the required third-party origins", () => {
  assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe-eval/);
  assert.match(directive(CONTENT_SECURITY_POLICY, "default-src"), /'self'/);
  assert.match(CONTENT_SECURITY_POLICY, /object-src 'none'/);
  assert.match(CONTENT_SECURITY_POLICY, /frame-ancestors 'self'/);
  assert.match(directive(CONTENT_SECURITY_POLICY, "frame-src"), /challenges\.cloudflare\.com/);
  assert.match(directive(CONTENT_SECURITY_POLICY, "frame-src"), /www\.paytr\.com/);
  assert.match(directive(CONTENT_SECURITY_POLICY, "script-src"), /challenges\.cloudflare\.com/);
  assert.match(directive(CONTENT_SECURITY_POLICY, "script-src"), /www\.paytr\.com/);
});

test("CSP connect-src no longer allows Firestore (telemetry is console-only)", () => {
  assert.doesNotMatch(directive(CONTENT_SECURITY_POLICY, "connect-src"), /firestore\.googleapis\.com/);
});

test("Fonts are self-hosted: no visitor IP goes to Google Fonts (KVKK m.9)", async () => {
  const { readFileSync } = await import("node:fs");
  assert.doesNotMatch(directive(CONTENT_SECURITY_POLICY, "font-src"), /gstatic/);
  assert.doesNotMatch(directive(CONTENT_SECURITY_POLICY, "style-src"), /googleapis/);
  for (const file of ["src/app/globals.css", "src/app/fonts.css"]) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /fonts\.(googleapis|gstatic)\.com/);
  }
});

test("applySecurityHeaders sets CSP and Permissions-Policy on storefront responses", () => {
  const response = applySecurityHeaders(new Response("<!doctype html>", { status: 200 }), "/");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Security-Policy"), CONTENT_SECURITY_POLICY);
  assert.equal(response.headers.get("Permissions-Policy"), PERMISSIONS_POLICY);
  assert.equal(response.headers.get("X-Frame-Options"), "SAMEORIGIN");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
});

test("applySecurityHeaders keeps the admin pages out of frames and out of search", () => {
  for (const pathname of ["/yonetici-masasi-mb2026", "/admin"]) {
    const response = applySecurityHeaders(new Response("", { status: 200 }), pathname);
    assert.equal(response.headers.get("X-Frame-Options"), "DENY");
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow, noarchive, nosnippet");
  }
});

test("applySecurityHeaders keeps a route's own stricter CSP", () => {
  const routeResponse = new Response(null, {
    status: 200,
    headers: { "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
  const response = applySecurityHeaders(routeResponse, "/api/media");
  assert.equal(response.headers.get("Content-Security-Policy"), "default-src 'none'; sandbox");
});
