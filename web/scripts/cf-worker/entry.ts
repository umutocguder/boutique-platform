/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest } from "./next-server-shim.ts";
import * as adminAuthRoute from "../../src/app/api/admin/auth/route.ts";
import * as adminRefundRoute from "../../src/app/api/admin/refund/route.ts";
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
import * as ordersReturnRequestRoute from "../../src/app/api/orders/return-request/route.ts";
import * as ordersRoute from "../../src/app/api/orders/route.ts";
import * as paymentCallbackRoute from "../../src/app/api/payment/callback/route.ts";
import * as paymentTokenRoute from "../../src/app/api/payment/token/route.ts";
import * as productsRoute from "../../src/app/api/products/route.ts";
import * as settingsRoute from "../../src/app/api/settings/route.ts";

type RouteModule = {
  GET?: (req: any) => Promise<Response>;
  POST?: (req: any) => Promise<Response>;
  PATCH?: (req: any) => Promise<Response>;
  DELETE?: (req: any) => Promise<Response>;
};

const API_ROUTES: Record<string, RouteModule> = {
  "/api/admin/auth": adminAuthRoute,
  "/api/admin/refund": adminRefundRoute,
  "/api/auth/address": authAddressRoute,
  "/api/auth/captcha": authCaptchaRoute,
  "/api/auth/forgot-password": authForgotPasswordRoute,
  "/api/auth/login": authLoginRoute,
  "/api/auth/logout": authLogoutRoute,
  "/api/auth/me": authMeRoute,
  "/api/auth/otp": authOtpRoute,
  "/api/auth/register": authRegisterRoute,
  "/api/auth/resend-code": authResendCodeRoute,
  "/api/auth/reset-password": authResetPasswordRoute,
  "/api/auth/verify-email": authVerifyEmailRoute,
  "/api/coupons/validate": couponsValidateRoute,
  "/api/orders/return-request": ordersReturnRequestRoute,
  "/api/orders": ordersRoute,
  "/api/payment/callback": paymentCallbackRoute,
  "/api/payment/token": paymentTokenRoute,
  "/api/products": productsRoute,
  "/api/settings": settingsRoute,
};

function applySecurityHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("X-XSS-Protection", "1; mode=block");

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

export default {
  async fetch(request: Request, env: Record<string, any>): Promise<Response> {
    const g = globalThis as any;
    if (!g.process) {
      g.process = { env: {} };
    } else if (!g.process.env) {
      g.process.env = {};
    }
    for (const [k, v] of Object.entries(env || {})) {
      if (typeof v === "string") {
        g.process.env[k] = v;
      }
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    // 1. Block public /admin path with 307 redirect to home
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const homeUrl = new URL("/", request.url);
      return applySecurityHeaders(
        new Response(null, {
          status: 307,
          headers: { Location: String(homeUrl) },
        }),
        pathname
      );
    }

    // 2. Handle Server API Routes
    const routeModule = API_ROUTES[pathname];
    if (routeModule) {
      const method = request.method.toUpperCase() as keyof RouteModule;
      const handler = routeModule[method];
      if (!handler) {
        return applySecurityHeaders(
          new Response(JSON.stringify({ error: "Method Not Allowed" }), {
            status: 405,
            headers: { "Content-Type": "application/json" },
          }),
          pathname
        );
      }

      const nextReq = new NextRequest(request.url, {
        method: request.method,
        headers: request.headers,
        body:
          request.method === "GET" || request.method === "HEAD"
            ? undefined
            : request.body,
        // @ts-ignore
        duplex: "half",
      });

      const apiResp = await handler(nextReq);
      return applySecurityHeaders(apiResp, pathname);
    }

    // 3. Delegate static pages & assets to Cloudflare Pages ASSETS
    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      const assetResp = await env.ASSETS.fetch(request);
      return applySecurityHeaders(assetResp, pathname);
    }

    return new Response("Not Found", { status: 404 });
  },
};
