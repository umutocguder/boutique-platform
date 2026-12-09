/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/crypto-auth";
import {
  changeAdminPassword,
  completeAdminLogin,
  loginAdminWithPassword,
  logoutAdminSession,
  resendAdminLoginCode,
  verifyAdminSessionFromToken,
} from "@/lib/auth/admin-auth-service";
import { getRequestIp } from "@/lib/auth/runtime";
import { verifyAdminHumanCheck } from "@/lib/auth/human-check";
import { isProductionEnvironment } from "@/lib/runtime-env";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

function withNoStore(headers?: Record<string, string>): Record<string, string> {
  return { ...headers, ...NO_STORE_HEADERS };
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = await verifyAdminSessionFromToken(token);
  return NextResponse.json(result.body, { status: result.status, headers: withNoStore(result.headers) });
}

// Login is two requests: the password (step "login", the default) returns a pending token and emails a code;
// step "verify" trades the token and code for the session cookie; step "resend" mails a new code.
export async function POST(request: NextRequest) {
  let body: { step?: unknown; email?: unknown; password?: unknown; pendingToken?: unknown; code?: unknown; captchaToken?: unknown; captchaAnswer?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const ip = getRequestIp(request);
  // The human-check token is single-use and already spent on the password step; the pending token and code guard the rest.
  const isPasswordStep = body.step !== "verify" && body.step !== "resend";
  if (isPasswordStep) {
    const captchaOk = await verifyAdminHumanCheck({
      captchaToken: body.captchaToken,
      captchaAnswer: body.captchaAnswer,
      expectedAction: "admin_login",
      ip,
    });
    if (!captchaOk) {
      return NextResponse.json(
        {
          success: false,
          captchaRequired: true,
          error: "Güvenlik doğrulaması tamamlanamadı. Lütfen doğrulama kutucuğunu işaretleyiniz.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const result =
    body.step === "verify"
      ? await completeAdminLogin({ pendingToken: body.pendingToken, code: body.code, ip })
      : body.step === "resend"
        ? await resendAdminLoginCode({ pendingToken: body.pendingToken, ip })
        : await loginAdminWithPassword({ email: body.email, password: body.password, ip });

  const response = NextResponse.json(result.body, {
    status: result.status,
    headers: withNoStore(result.headers),
  });

  if (result.sessionToken && result.maxAgeSeconds) {
    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: result.sessionToken,
      httpOnly: true,
      secure: isProductionEnvironment(),
      sameSite: "strict",
      path: "/",
      maxAge: result.maxAgeSeconds,
    });
  }

  return response;
}

export async function PATCH(request: NextRequest) {
  let body: { currentPassword?: unknown; newPassword?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = await changeAdminPassword({
    token,
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
    ip: getRequestIp(request),
  });

  const response = NextResponse.json(result.body, { status: result.status, headers: withNoStore(result.headers) });
  if (result.sessionToken && result.maxAgeSeconds) {
    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: result.sessionToken,
      httpOnly: true,
      secure: isProductionEnvironment(),
      sameSite: "strict",
      path: "/",
      maxAge: result.maxAgeSeconds,
    });
  }
  return response;
}

export async function DELETE(request: NextRequest) {
  const revokeAll = new URL(request.url).searchParams.get("all") === "true";
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = await logoutAdminSession(token, revokeAll);

  const response = NextResponse.json(result.body, { status: result.status, headers: withNoStore(result.headers) });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: isProductionEnvironment(),
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });

  return response;
}
