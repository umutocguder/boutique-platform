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
  validatePasswordStrength,
  resetCustomerPassword,
  normalizePhone,
  normalizeEmail,
} from "@/lib/customer-service";
import fs from "fs";
import path from "path";
import os from "os";

const TMP_OTP_FILE = path.join(os.tmpdir(), "misbetyy_otp_cache.json");

function verifyAndConsumeOtp(target: string, inputCode: string): { valid: boolean; error?: string } {
  try {
    if (!fs.existsSync(TMP_OTP_FILE)) {
      return { valid: false, error: "Doğrulama kodu bulunamadı. Lütfen yeni kod talep ediniz." };
    }
    const cache = JSON.parse(fs.readFileSync(TMP_OTP_FILE, "utf-8"));
    const phoneKey = `sms:${normalizePhone(target)}`;
    const emailKey = `email:${normalizeEmail(target)}`;
    const record = cache[phoneKey] || cache[emailKey];

    if (!record) {
      return { valid: false, error: "Doğrulama kodu bulunamadı veya süresi doldu." };
    }

    if (Date.now() > record.expiresAt) {
      delete cache[phoneKey];
      delete cache[emailKey];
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
    delete cache[phoneKey];
    delete cache[emailKey];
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
    const rateLimit = checkRateLimit(`reset_${ip}`);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla şifre sıfırlama talebi yapıldı. Lütfen daha sonra tekrar deneyiniz." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const rawIdentifier = sanitizeInput(body.identifier || body.phone || body.email || "").trim();
    const otpCode = String(body.otpCode || "").trim();
    const newPassword = String(body.newPassword || "");
    const newPasswordConfirm = String(body.newPasswordConfirm || "");

    if (!rawIdentifier) {
      return NextResponse.json(
        { error: "Lütfen kayıtlı telefon numaranızı veya e-posta adresinizi giriniz." },
        { status: 400 }
      );
    }

    const customer = findCustomerByIdentifier(rawIdentifier);
    if (!customer) {
      return NextResponse.json(
        { error: "Bu bilgilere sahip kayıtlı bir kullanıcı bulunamadı." },
        { status: 404 }
      );
    }

    if (!otpCode || otpCode.length !== 6) {
      return NextResponse.json(
        { error: "Lütfen telefonunuza gelen 6 haneli doğrulama kodunu giriniz." },
        { status: 400 }
      );
    }

    const otpCheck = verifyAndConsumeOtp(rawIdentifier, otpCode);
    if (!otpCheck.valid) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return NextResponse.json({ error: strength.error }, { status: 400 });
    }

    if (newPassword !== newPasswordConfirm) {
      return NextResponse.json(
        { error: "Yeni şifreler birbiriyle eşleşmiyor." },
        { status: 400 }
      );
    }

    const success = resetCustomerPassword(rawIdentifier, newPassword);
    if (!success) {
      return NextResponse.json(
        { error: "Şifre güncellenemedi." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Şifreniz başarıyla güncellendi ve hesap kilidiniz kaldırıldı. Yeni şifrenizle giriş yapabilirsiniz.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Şifre sıfırlama işlemi sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
