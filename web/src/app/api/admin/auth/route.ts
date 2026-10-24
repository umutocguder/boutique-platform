/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  timingSafeEqualString,
  createSignedSessionToken,
  verifySignedSessionToken,
  ADMIN_COOKIE_NAME,
  DEFAULT_SESSION_DURATION_MS,
  SERVER_SECURITY_CONFIG,
} from "@/lib/crypto-auth";
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from "@/lib/server-rate-limit";
import { isFirestoreConfigured } from "@/lib/firestore-rest";
import { FirestoreAuthStore } from "@/lib/auth/firestore-store";
import { logger } from "@/telemetry/logger";

const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_WINDOW_SECONDS = 15 * 60;
const ADMIN_LOCK_SECONDS = 15 * 60;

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

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const now = Date.now();
  const cloudStore = isFirestoreConfigured() ? new FirestoreAuthStore() : null;
  const cloudIpKey = `admin:pin:ip:${ip}`;
  const cloudGlobalKey = "admin:pin:global";

  if (cloudStore) {
    try {
      const [ipState, globalState] = await Promise.all([
        cloudStore.getThrottle(cloudIpKey),
        cloudStore.getThrottle(cloudGlobalKey),
      ]);
      const lockedUntil = Math.max(ipState?.lockedUntil ?? 0, globalState?.lockedUntil ?? 0);
      if (lockedUntil > now) {
        const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
        return NextResponse.json(
          {
            success: false,
            error: `Çok fazla hatalı deneme yapıldı. Güvenlik nedeniyle erişim kilitlendi. Lütfen ${retryAfterSeconds} saniye sonra tekrar deneyiniz.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfterSeconds) },
          }
        );
      }
    } catch {}
  }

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

  const isMatch = timingSafeEqualString(pin.trim(), SERVER_SECURITY_CONFIG.adminPin);

  if (!isMatch) {
    const attemptRecord = recordFailedAttempt(ip);
    let remainingAttempts = attemptRecord.remainingAttempts;
    let isLocked = attemptRecord.isLocked;
    let retryAfterSeconds = attemptRecord.retryAfterSeconds || ADMIN_LOCK_SECONDS;

    if (cloudStore) {
      try {
        const [ipState] = await Promise.all([
          cloudStore.registerFailure(cloudIpKey, ADMIN_MAX_ATTEMPTS, ADMIN_WINDOW_SECONDS, ADMIN_LOCK_SECONDS),
          cloudStore.registerFailure(cloudGlobalKey, ADMIN_MAX_ATTEMPTS * 3, ADMIN_WINDOW_SECONDS, ADMIN_LOCK_SECONDS),
        ]);
        remainingAttempts = Math.max(0, ADMIN_MAX_ATTEMPTS - ipState.failures);
        if (ipState.lockedUntil && ipState.lockedUntil > now) {
          isLocked = true;
          retryAfterSeconds = Math.max(1, Math.ceil((ipState.lockedUntil - now) / 1000));
        }
      } catch {}
    }

    logger.trackAdminAction("ADMIN_LOGIN_FAILED", {
      ip,
      remainingAttempts,
      isLocked,
    });

    if (isLocked) {
      return NextResponse.json(
        {
          success: false,
          error: `5 hatalı deneme yapıldı! Güvenlik nedeniyle panel ${retryAfterSeconds} saniye kilitlendi.`,
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: `Hatalı PIN kodu! Kalan deneme hakkı: ${remainingAttempts}`,
      },
      { status: 401 }
    );
  }

  resetRateLimit(ip);
  if (cloudStore) {
    try {
      await cloudStore.clearThrottle(cloudIpKey);
    } catch {}
  }

  const token = await createSignedSessionToken({
    role: "admin",
    issuedAt: now,
    expiresAt: now + DEFAULT_SESSION_DURATION_MS,
    boutiqueId: "b_misbetyy",
  });

  logger.trackAdminAction("ADMIN_LOGIN_SUCCESS", { ip });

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
