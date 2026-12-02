/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/crypto-auth";
import {
  changeAdminPassword,
  loginAdminWithPassword,
  logoutAdminSession,
  verifyAdminSessionFromToken,
} from "@/lib/auth/admin-auth-service";
import { getRequestIp } from "@/lib/auth/runtime";
import { isCaptchaBypassAllowed, isTurnstileConfigured, verifyTurnstile } from "@/lib/auth/turnstile";
import { isProductionEnvironment } from "@/lib/runtime-env";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = await verifyAdminSessionFromToken(token);
  return NextResponse.json(result.body, { status: result.status, headers: result.headers });
}

export async function POST(request: NextRequest) {
  let body: { email?: unknown; password?: unknown; captchaToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const ip = getRequestIp(request);
  if ((isProductionEnvironment() || isTurnstileConfigured()) && !isCaptchaBypassAllowed()) {
    const captchaOk = await verifyTurnstile(body?.captchaToken, "admin_login", ip);
    if (!captchaOk) {
      return NextResponse.json(
        {
          success: false,
          captchaRequired: true,
          error: "Güvenlik doğrulaması tamamlanamadı. Lütfen doğrulama kutucuğunu işaretleyiniz.",
        },
        { status: 400 }
      );
    }
  }

  const result = await loginAdminWithPassword({
    email: body.email,
    password: body.password,
    ip,
  });

  const response = NextResponse.json(result.body, {
    status: result.status,
    headers: result.headers,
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
  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const result = await changeAdminPassword({
    token,
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
    ip: getRequestIp(request),
  });

  const response = NextResponse.json(result.body, { status: result.status });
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

  const response = NextResponse.json(result.body, { status: result.status });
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
