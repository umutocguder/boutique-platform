/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { anonymizeCustomerOrders } from "../order-store.ts";
import {
  getEnv,
  isProductionEnvironment,
  resolveCustomerMasterSecret,
} from "../runtime-env.ts";
import { D1AuthStore } from "./d1-store.ts";
import { ProductionMailer } from "./mailer.ts";
import { createAuthService } from "./service.ts";
import type { AuthService } from "./service.ts";
import type { AuthResult } from "./types.ts";

export const CUSTOMER_SESSION_COOKIE = "mb_customer_session";

export function resolveMasterSecret(): string {
  return resolveCustomerMasterSecret();
}

export function getAuthService(): AuthService {
  const store = new D1AuthStore();
  const mailer = new ProductionMailer();
  return createAuthService({
    store,
    mailer,
    masterSecret: resolveMasterSecret(),
    requireCaptcha: true,
    autoVerifyOnRegister: false,
    onAccountAnonymized: async (email, phones) => {
      await anonymizeCustomerOrders(email, phones);
    },
  });
}

export function getRequestIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) {
    return cfIp.trim();
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

export function getSessionTokenFromRequest(request: NextRequest): string | undefined {
  const cookieToken = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export async function toNextResponse(
  result: AuthResult,
  _previewEmail?: unknown
): Promise<NextResponse> {
  const response = NextResponse.json(result.body, { status: result.status });
  const secureCookie = isProductionEnvironment();

  if (result.session) {
    response.cookies.set(CUSTOMER_SESSION_COOKIE, result.session.token, {
      httpOnly: true,
      secure: secureCookie,
      sameSite: "strict",
      path: "/",
      maxAge: result.session.maxAgeSeconds,
    });
  } else if (result.clearSession) {
    response.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
      httpOnly: true,
      secure: secureCookie,
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
