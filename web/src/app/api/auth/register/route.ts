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
  createCustomerAccount,
  validatePasswordStrength,
  toSafeCustomerUser,
  createCustomerSessionToken,
  normalizePhone,
  normalizeEmail,
} from "@/lib/customer-service";
import fs from "fs";
import path from "path";
import os from "os";

const TMP_OTP_FILE = path.join(os.tmpdir(), "misbetyy_otp_cache.json");

function verifyAndConsumeOtp(phone: string, inputCode: string): { valid: boolean; error?: string } {
  try {
    if (!fs.existsSync(TMP_OTP_FILE)) {
      return { valid: false, error: "Doğrulama kodu bulunamadı. Lütfen yeni kod talep ediniz." };
    }
    const cache = JSON.parse(fs.readFileSync(TMP_OTP_FILE, "utf-8"));
    const key = `sms:${phone}`;
    const record = cache[key];

    if (!record) {
      return { valid: false, error: "Doğrulama kodu bulunamadı veya süresi doldu." };
    }

    if (Date.now() > record.expiresAt) {
      delete cache[key];
      try {
        fs.writeFileSync(TMP_OTP_FILE, JSON.stringify(cache), "utf-8");
      } catch {}
      return { valid: false, error: "Doğrulama kodunun süresi doldu. Lütfen tekrar kod talep ediniz." };
    }

    if (record.code !== inputCode.trim()) {
      record.attempts = (record.attempts || 0) + 1;
      try {
        fs.writeFileSync(TMP_OTP_FILE, JSON.stringify(cache), "utf-8");
      } catch {}
      return { valid: false, error: "Girdiğiniz 6 haneli doğrulama kodu hatalıdır." };
    }

    // Success: consume OTP
    delete cache[key];
    try {
      fs.writeFileSync(TMP_OTP_FILE, JSON.stringify(cache), "utf-8");
    } catch {}
    return { valid: true };
  } catch {
    return { valid: false, error: "Doğrulama kontrolünde teknik bir hata oluştu." };
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    const rateLimit = checkRateLimit(`reg_${ip}`);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla kayıt isteği gönderildi. Lütfen birkaç dakika sonra tekrar deneyiniz." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const fullName = sanitizeInput(body.fullName || "").trim();
    const phone = sanitizeInput(body.phone || "").trim();
    const email = sanitizeInput(body.email || "").trim();
    const password = String(body.password || "");
    const passwordConfirm = String(body.passwordConfirm || "");
    const otpCode = String(body.otpCode || "").trim();

    // 1. Name validation
    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Lütfen adınızı ve soyadınızı eksiksiz giriniz." },
        { status: 400 }
      );
    }

    // 2. Phone validation
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || cleanPhone.length < 10) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00)." },
        { status: 400 }
      );
    }

    // 3. Email validation (if provided)
    const cleanEmail = normalizeEmail(email);
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir e-posta adresi giriniz." },
        { status: 400 }
      );
    }

    // 4. Password validation
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      return NextResponse.json({ error: strength.error }, { status: 400 });
    }

    if (password !== passwordConfirm) {
      return NextResponse.json(
        { error: "Girdiğiniz şifreler birbiriyle eşleşmiyor." },
        { status: 400 }
      );
    }

    // 5. Existing user check
    const existing = findCustomerByIdentifier(cleanPhone) || (cleanEmail ? findCustomerByIdentifier(cleanEmail) : null);
    if (existing) {
      return NextResponse.json(
        { error: "Bu telefon numarası veya e-posta adresiyle kayıtlı bir hesap zaten var. Lütfen giriş yapınız." },
        { status: 409 }
      );
    }

    // 6. OTP Verification check
    if (otpCode) {
      const otpCheck = verifyAndConsumeOtp(cleanPhone, otpCode);
      if (!otpCheck.valid) {
        return NextResponse.json({ error: otpCheck.error }, { status: 400 });
      }
    }

    // 7. Create Account with salted PBKDF2 hash
    const newAccount = createCustomerAccount({
      fullName,
      phone: cleanPhone,
      email: cleanEmail,
      password,
    });

    const safeUser = toSafeCustomerUser(newAccount);
    const sessionToken = createCustomerSessionToken(newAccount);

    const response = NextResponse.json({
      success: true,
      message: "Hesabınız başarıyla oluşturuldu.",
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
      { error: "Kayıt işlemi sırasında bir hata oluştu. Lütfen tekrar deneyiniz." },
      { status: 500 }
    );
  }
}
