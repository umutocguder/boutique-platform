/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { getEnv, runWithWorkerContext, type WorkerRuntimeBindings } from "../../src/lib/runtime-env.ts";
import { isAdminRequest } from "../../src/lib/admin-request.ts";
import { isCrossOriginCookieMutation, isCrossOriginMutation } from "../../src/lib/request-origin.ts";
import { applySecurityHeaders } from "../../src/lib/security-headers.ts";
import { renderAdminGateResponse } from "./admin-gate.ts";
import cspHashes from "./csp-hashes.json";
import { handleProductPageRequest, handleSitemapRequest } from "./seo-routes.ts";
import { NextRequest } from "./next-server-shim.ts";
import { productIdFromPathname } from "../../src/lib/product-seo.ts";
import * as adminAuthRoute from "../../src/app/api/admin/auth/route.ts";
import * as adminAuthResetRoute from "../../src/app/api/admin/auth/reset/route.ts";
import * as adminPaymentReconciliationRoute from "../../src/app/api/admin/payment-reconciliation/route.ts";
import * as adminRefundRoute from "../../src/app/api/admin/refund/route.ts";
import * as adminUploadRoute from "../../src/app/api/admin/upload/route.ts";
import * as authAddressRoute from "../../src/app/api/auth/address/route.ts";
import * as authCaptchaRoute from "../../src/app/api/auth/captcha/route.ts";
import * as authForgotPasswordRoute from "../../src/app/api/auth/forgot-password/route.ts";
import * as authLoginRoute from "../../src/app/api/auth/login/route.ts";
import * as authLogoutRoute from "../../src/app/api/auth/logout/route.ts";
import * as authMeRoute from "../../src/app/api/auth/me/route.ts";
import * as authOtpRoute from "../../src/app/api/auth/otp/route.ts";
import * as authRegisterRoute from "../../src/app/api/auth/register/route.ts";
import * as authResendCodeRoute from "../../src/app/api/auth/resend-code/route.ts";
import * as authResetPasswordRoute from "../../src/app/api/auth/reset-password/route.ts";
import * as authVerifyEmailRoute from "../../src/app/api/auth/verify-email/route.ts";
import * as couponsValidateRoute from "../../src/app/api/coupons/validate/route.ts";
import * as mediaRoute from "../../src/app/api/media/route.ts";
import * as ordersReturnRequestRoute from "../../src/app/api/orders/return-request/route.ts";
import * as ordersRoute from "../../src/app/api/orders/route.ts";
import * as paymentCallbackRoute from "../../src/app/api/payment/callback/route.ts";
import * as paymentTokenRoute from "../../src/app/api/payment/token/route.ts";
import * as productsRoute from "../../src/app/api/products/route.ts";
import * as settingsRoute from "../../src/app/api/settings/route.ts";

type RouteHandler = (req: NextRequest) => Promise<Response>;

type RouteModule = {
  GET?: RouteHandler;
  POST?: RouteHandler;
  PATCH?: RouteHandler;
  DELETE?: RouteHandler;
};

const API_ROUTES: Record<string, RouteModule> = {
  "/api/admin/auth": adminAuthRoute as unknown as RouteModule,
  "/api/admin/auth/reset": adminAuthResetRoute as unknown as RouteModule,
  "/api/admin/payment-reconciliation": adminPaymentReconciliationRoute as unknown as RouteModule,
  "/api/admin/refund": adminRefundRoute as unknown as RouteModule,
  "/api/admin/upload": adminUploadRoute as unknown as RouteModule,
  "/api/auth/address": authAddressRoute as unknown as RouteModule,
  "/api/auth/captcha": authCaptchaRoute as unknown as RouteModule,
  "/api/auth/forgot-password": authForgotPasswordRoute as unknown as RouteModule,
  "/api/auth/login": authLoginRoute as unknown as RouteModule,
  "/api/auth/logout": authLogoutRoute as unknown as RouteModule,
  "/api/auth/me": authMeRoute as unknown as RouteModule,
  "/api/auth/otp": authOtpRoute as unknown as RouteModule,
  "/api/auth/register": authRegisterRoute as unknown as RouteModule,
  "/api/auth/resend-code": authResendCodeRoute as unknown as RouteModule,
  "/api/auth/reset-password": authResetPasswordRoute as unknown as RouteModule,
  "/api/auth/verify-email": authVerifyEmailRoute as unknown as RouteModule,
  "/api/coupons/validate": couponsValidateRoute as unknown as RouteModule,
  "/api/media": mediaRoute as unknown as RouteModule,
  "/api/orders/return-request": ordersReturnRequestRoute as unknown as RouteModule,
  "/api/orders": ordersRoute as unknown as RouteModule,
  "/api/payment/callback": paymentCallbackRoute as unknown as RouteModule,
  "/api/payment/token": paymentTokenRoute as unknown as RouteModule,
  "/api/products": productsRoute as unknown as RouteModule,
  "/api/settings": settingsRoute as unknown as RouteModule,
};

async function handleRequest(request: Request, env: WorkerRuntimeBindings): Promise<Response> {
  const url = new URL(request.url);
  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(url.pathname);
  } catch {
    return applySecurityHeaders(
      new Response(JSON.stringify({ error: "Geçersiz istek." }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }),
      "/"
    );
  }
  const pathname = decodedPathname.replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
  const lowerPath = pathname.toLowerCase();

  // Exact segment match on canonical lowercase path; .html/.txt siblings of /admin are redirected too.
  const adminBasePath = lowerPath.replace(/\.(html|txt)$/, "");
  if (adminBasePath === "/admin" || adminBasePath.startsWith("/admin/")) {
    // Relative Location keeps the redirect on the request's own host.
    return applySecurityHeaders(
      new Response(null, {
        status: 307,
        headers: { Location: "/" },
      }),
      pathname
    );
  }

  const isAdminChunkPath =
    lowerPath.startsWith("/_next/static/chunks/app/yonetici-masasi-mb2026/") ||
    lowerPath.startsWith("/_next/static/chunks/app/admin/");

  const isAdminUiPath =
    lowerPath === "/yonetici-masasi-mb2026" ||
    lowerPath === "/yonetici-masasi-mb2026.html" ||
    lowerPath === "/yonetici-masasi-mb2026.txt" ||
    lowerPath.startsWith("/yonetici-masasi-mb2026/");
  if ((isAdminUiPath || isAdminChunkPath) && (request.method === "GET" || request.method === "HEAD")) {
    try {
      const gateReq = new NextRequest(request.url, { method: request.method, headers: request.headers });
      if (!(await isAdminRequest(gateReq))) {
        if (isAdminChunkPath || lowerPath.endsWith(".txt")) {
          return applySecurityHeaders(
            new Response("Unauthorized", {
              status: 401,
              headers: { "Cache-Control": "no-store, private" },
            }),
            pathname
          );
        }
        const siteKey =
          getEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY") ||
          process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
          "";
        return await renderAdminGateResponse(pathname, siteKey);
      }
    } catch {
      return applySecurityHeaders(
        new Response("Unauthorized", {
          status: 401,
          headers: { "Cache-Control": "no-store, private" },
        }),
        pathname
      );
    }
  }

  // Product pages and the sitemap are rendered per request from D1, so they run before the static assets.
  if (request.method === "GET" || request.method === "HEAD") {
    const routeTable = (cspHashes as { default?: string[]; routes?: Record<string, string[]> }).routes || {};
    if (pathname === "/sitemap.xml") {
      return applySecurityHeaders(await handleSitemapRequest(request), pathname);
    }
    if (productIdFromPathname(url.pathname) !== null) {
      const shellHashes = routeTable["/"] || (cspHashes as { default?: string[] }).default;
      const productResp = await handleProductPageRequest(request, env.ASSETS);
      return applySecurityHeaders(productResp, pathname, shellHashes);
    }
  }

  const routeModule = API_ROUTES[pathname];
  if (routeModule) {
    const method = request.method.toUpperCase() as keyof RouteModule;
    const handler = routeModule[method];
    if (!handler) {
      return applySecurityHeaders(
        new Response(JSON.stringify({ error: "Method Not Allowed" }), {
          status: 405,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }),
        pathname
      );
    }

    try {
      const configuredSiteUrl = getEnv("NEXT_PUBLIC_SITE_URL");
      const extraAllowedOrigins = configuredSiteUrl ? [configuredSiteUrl] : undefined;
      const skipOriginGuard = pathname === "/api/payment/callback";
      if (
        !skipOriginGuard &&
        (isCrossOriginMutation(request, extraAllowedOrigins) ||
          isCrossOriginCookieMutation(request, extraAllowedOrigins))
      ) {
        return applySecurityHeaders(
          new Response(JSON.stringify({ error: "Forbidden" }), {
            status: 403,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }),
          pathname
        );
      }

      // Cookie parsing runs in the NextRequest constructor, so a malformed Cookie header is caught here.
      const nextReq = new NextRequest(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
        // @ts-expect-error duplex required by Fetch Request stream body in Workers
        duplex: "half",
      });

      const apiResp = await handler(nextReq);
      return applySecurityHeaders(apiResp, pathname);
    } catch (error) {
      if (error instanceof URIError) {
        return applySecurityHeaders(
          new Response(JSON.stringify({ error: "Geçersiz istek." }), {
            status: 400,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }),
          pathname
        );
      }
      const msg = error instanceof Error ? error.message : "Internal Server Error";
      const isConfigErr =
        msg.startsWith("D1_BINDING_MISSING") || msg.startsWith("MISSING_OR_WEAK_SECRET");
      console.error(`[Worker API Error] ${method} ${pathname}:`, msg);
      return applySecurityHeaders(
        new Response(
          JSON.stringify({
            error: isConfigErr
              ? "Sunucu yapılandırması eksik veya veritabanı bağlantısı kurulamadı."
              : "Sunucu hatası oluştu.",
          }),
          {
            status: isConfigErr ? 503 : 500,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }
        ),
        pathname
      );
    }
  }

  if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
    const assetUrl = new URL(request.url);
    assetUrl.pathname = pathname;
    const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));
    const contentType = assetResp.headers.get("content-type") || "";
    const isHtml = contentType.includes("text/html");
    const routeTable = (cspHashes as { default?: string[]; routes?: Record<string, string[]> }).routes || {};
    const routeHashes = isHtml
      ? routeTable[pathname] || routeTable[pathname.replace(/\.html$/, "")] || (cspHashes as { default?: string[] }).default
      : undefined;
    const finalResp = applySecurityHeaders(assetResp, pathname, routeHashes);
    if (isAdminUiPath || isAdminChunkPath) {
      const headers = new Headers(finalResp.headers);
      headers.set("Cache-Control", "no-store, private");
      return new Response(finalResp.body, {
        status: finalResp.status,
        statusText: finalResp.statusText,
        headers,
      });
    }
    return finalResp;
  }

  return applySecurityHeaders(new Response("Not Found", { status: 404 }), pathname);
}

export default {
  async fetch(request: Request, env: WorkerRuntimeBindings): Promise<Response> {
    return runWithWorkerContext(env, () => handleRequest(request, env));
  },
};
