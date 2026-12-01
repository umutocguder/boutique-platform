/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { getEnv, runWithWorkerContext, type WorkerRuntimeBindings } from "../../src/lib/runtime-env.ts";
import { isCrossOriginCookieMutation } from "../../src/lib/request-origin.ts";
import { applySecurityHeaders } from "../../src/lib/security-headers.ts";
import { NextRequest } from "./next-server-shim.ts";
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
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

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
      if (isCrossOriginCookieMutation(request, configuredSiteUrl ? [configuredSiteUrl] : undefined)) {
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
    const assetResp = await env.ASSETS.fetch(request);
    return applySecurityHeaders(assetResp, pathname);
  }

  return new Response("Not Found", { status: 404 });
}

export default {
  async fetch(request: Request, env: WorkerRuntimeBindings): Promise<Response> {
    return runWithWorkerContext(env, () => handleRequest(request, env));
  },
};
