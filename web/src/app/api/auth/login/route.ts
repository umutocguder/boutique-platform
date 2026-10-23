/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { sanitizeInput } from "@/lib/security";
import { checkRateLimit } from "@/lib/server-rate-limit";
import {
  findCustomerByIdentifier,
  verifyPassword,
  performDummyHashVerification,
  checkAccountLockout,
  recordFailedLogin,
  resetFailedLogin,
  toSafeCustomerUser,
  createCustomerSessionToken,
} from "@/lib/customer-service";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

    // 1. IP rate limiting
    const rateLimit = checkRateLimit(`login_${ip}`);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Çok fazla deneme yapıldı. Lütfen ${rateLimit.retryAfterSeconds || 60} saniye sonra tekrar deneyiniz.`,
          isLocked: true,
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const rawIdentifier = sanitizeInput(body.identifier || body.phone || body.email || "").trim();
    const password = String(body.password || "");

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { error: "Lütfen telefon/e-posta bilginizi ve şifrenizi giriniz." },
        { status: 400 }
      );
    }

    // 2. Check if account or IP is locked out
    const lockout = checkAccountLockout(rawIdentifier, ip);
    if (lockout.isLocked) {
      return NextResponse.json(
        {
          error: `Çok fazla hatalı giriş denemesi yapıldı. Hesabınız güvenliğiniz için 15 dakika süreyle kilitlenmiştir. Lütfen ${lockout.remainingMinutes} dakika sonra tekrar deneyiniz veya şifrenizi sıfırlayınız.`,
          isLocked: true,
          remainingMinutes: lockout.remainingMinutes,
          remainingSeconds: lockout.remainingSeconds,
        },
        { status: 429 }
      );
    }

    // 3. User lookup
    const customer = findCustomerByIdentifier(rawIdentifier);

    if (!customer) {
      // Timing attack countermeasure
      performDummyHashVerification(password);
      const attempt = recordFailedLogin(rawIdentifier, ip);

      if (attempt.isLocked) {
        return NextResponse.json(
          {
            error: "5 kez hatalı deneme yapıldı. Güvenlik nedeniyle erişim 15 dakika süreyle kilitlenmiştir.",
            isLocked: true,
            remainingAttempts: 0,
            remainingMinutes: 15,
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          error: `Girdiğiniz kullanıcı bilgileri hatalıdır. Kalan deneme hakkı: ${attempt.remainingAttempts}`,
          remainingAttempts: attempt.remainingAttempts,
        },
        { status: 401 }
      );
    }

    // 4. Verify Password
    const isPasswordValid = verifyPassword(password, customer.passwordSalt, customer.passwordHash);

    if (!isPasswordValid) {
      const attempt = recordFailedLogin(rawIdentifier, ip);

      if (attempt.isLocked) {
        return NextResponse.json(
          {
            error: "5 kez hatalı şifre girildi! Hesabınız güvenliğiniz için 15 dakika kilitlenmiştir. Şifrenizi sıfırlayabilirsiniz.",
            isLocked: true,
            remainingAttempts: 0,
            remainingMinutes: 15,
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          error: `Girdiğiniz şifre hatalıdır. Kalan deneme hakkı: ${attempt.remainingAttempts}`,
          remainingAttempts: attempt.remainingAttempts,
        },
        { status: 401 }
      );
    }

    // 5. Success: Reset failure count and produce session
    resetFailedLogin(rawIdentifier, ip);
    const safeUser = toSafeCustomerUser(customer);
    const sessionToken = createCustomerSessionToken(customer);

    const response = NextResponse.json({
      success: true,
      message: "Giriş başarılı.",
      customer: safeUser,
      token: sessionToken,
    });

    // Set secure cookie
    response.cookies.set("mb_customer_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: "/",
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { error: "Giriş işlemi sırasında teknik bir hata oluştu." },
      { status: 500 }
    );
  }
}
