/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { 
  timingSafeEqualString, 
  createSignedSessionToken, 
  verifySignedSessionToken, 
  ADMIN_COOKIE_NAME, 
  DEFAULT_SESSION_DURATION_MS, 
  SERVER_SECURITY_CONFIG 
} from "@/lib/crypto-auth";
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from "@/lib/server-rate-limit";
import { logger } from "@/telemetry/logger";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}

/**
 * GET /api/admin/auth
 * Verifies if the incoming request has a valid, cryptographically signed admin session cookie.
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const result = await verifySignedSessionToken(token);
  if (!result.valid) {
    return NextResponse.json({ authenticated: false, error: result.error }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    expiresAt: result.payload?.expiresAt,
  });
}

/**
 * POST /api/admin/auth
 * Authenticates admin PIN with rate limiting and issues an HttpOnly HMAC-signed session cookie.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  // 1. Rate limiting check
  const rateLimitStatus = checkRateLimit(ip);
  if (!rateLimitStatus.allowed) {
    logger.trackSecurityIncident({
      type: "RATE_LIMIT_LOCKOUT",
      ip,
      retryAfterSeconds: rateLimitStatus.retryAfterSeconds,
    });

    return NextResponse.json(
      {
        success: false,
        error: `Çok fazla hatalı deneme yapıldı. Güvenlik nedeniyle erişim kilitlendi. Lütfen ${rateLimitStatus.retryAfterSeconds} saniye sonra tekrar deneyiniz.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimitStatus.retryAfterSeconds || 60),
        },
      }
    );
  }

  // 2. Body parsing
  let body: { pin?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const { pin } = body;
  if (!pin || typeof pin !== "string") {
    return NextResponse.json({ success: false, error: "PIN kodu gereklidir." }, { status: 400 });
  }

  // 3. Timing-safe comparison against server secret
  const isMatch = timingSafeEqualString(pin.trim(), SERVER_SECURITY_CONFIG.adminPin);

  if (!isMatch) {
    const attemptRecord = recordFailedAttempt(ip);
    logger.trackAdminAction("ADMIN_LOGIN_FAILED", {
      ip,
      remainingAttempts: attemptRecord.remainingAttempts,
      isLocked: attemptRecord.isLocked,
    });

    if (attemptRecord.isLocked) {
      return NextResponse.json(
        {
          success: false,
          error: `5 hatalı deneme yapıldı! Güvenlik nedeniyle panel ${attemptRecord.retryAfterSeconds} saniye kilitlendi.`,
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: `Hatalı PIN kodu! Kalan deneme hakkı: ${attemptRecord.remainingAttempts}`,
      },
      { status: 401 }
    );
  }

  // 4. Reset rate limiter on success
  resetRateLimit(ip);

  // 5. Create HMAC-signed session token
  const now = Date.now();
  const token = await createSignedSessionToken({
    role: "admin",
    issuedAt: now,
    expiresAt: now + DEFAULT_SESSION_DURATION_MS,
    boutiqueId: "b_misbetyy",
  });

  logger.trackAdminAction("ADMIN_LOGIN_SUCCESS", { ip });

  // 6. Set secure HttpOnly cookie
  const response = NextResponse.json({
    success: true,
    message: "Yönetici girişi başarıyla doğrulandı.",
  });

  const isProduction = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: Math.floor(DEFAULT_SESSION_DURATION_MS / 1000),
  });

  return response;
}

/**
 * DELETE /api/admin/auth
 * Logs out the administrator by clearing the HttpOnly session cookie.
 */
export async function DELETE() {
  const response = NextResponse.json({
    success: true,
    message: "Oturum başarıyla kapatıldı.",
  });

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });

  logger.trackAdminAction("ADMIN_LOGOUT");
  return response;
}
