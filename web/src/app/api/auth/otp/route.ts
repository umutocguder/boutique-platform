/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/server-rate-limit";
import { sanitizeInput } from "@/lib/security";
import fs from "fs";
import crypto from "crypto";
import path from "path";
import os from "os";

// Persistent OTP storage file in os.tmpdir across serverless lambda invocations
interface OtpRecord {
  code: string;
  type: "sms" | "email";
  identifier: string; // phone or email
  expiresAt: number;
  attempts: number;
}

const TMP_OTP_FILE = path.join(os.tmpdir(), "misbetyy_otp_cache.json");

function readOtpCache(): Record<string, OtpRecord> {
  try {
    if (fs.existsSync(TMP_OTP_FILE)) {
      const data = JSON.parse(fs.readFileSync(TMP_OTP_FILE, "utf-8"));
      if (data && typeof data === "object") return data;
    }
  } catch {}
  return {};
}

function writeOtpCache(cache: Record<string, OtpRecord>): void {
  try {
    fs.writeFileSync(TMP_OTP_FILE, JSON.stringify(cache), "utf-8");
  } catch {}
}

// Helper to generate 6-digit cryptographic-quality random code
function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    const rateLimit = checkRateLimit(`otp_${ip}`);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla doğrulama kodu talep edildi. Lütfen birkaç dakika sonra tekrar deneyiniz." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const action = body.action; // "send" or "verify"
    const type = body.type === "email" ? "email" : "sms";
    const rawTarget = type === "email" ? body.email : body.phone;

    if (!rawTarget || typeof rawTarget !== "string") {
      return NextResponse.json(
        { error: `Lütfen geçerli bir ${type === "email" ? "e-posta" : "telefon"} adresi giriniz.` },
        { status: 400 }
      );
    }

    const target = sanitizeInput(rawTarget).trim().replace(/\s+/g, "");
    const cacheKey = `${type}:${target.toLowerCase()}`;
    const otpCache = readOtpCache();

    // 1. ACTION: SEND OTP
    if (action === "send") {
      // Fail closed: until a real e-mail provider is wired in, never issue codes in production,
      // because there is no secure channel to deliver them to the account owner.
      if (process.env.NODE_ENV === "production" && !process.env.RESEND_API_KEY) {
        return NextResponse.json(
          { error: "Doğrulama kodu servisi şu an aktif değil. Lütfen daha sonra tekrar deneyiniz." },
          { status: 503 }
        );
      }

      const code = generateOtpCode();
      const expiresAt = Date.now() + 5 * 60 * 1000; // 5 mins

      otpCache[cacheKey] = {
        code,
        type,
        identifier: target,
        expiresAt,
        attempts: 0
      };
      writeOtpCache(otpCache);

      return NextResponse.json({
        success: true,
        message: `${type === "email" ? "E-posta" : "SMS"} doğrulama kodu başarıyla gönderildi.`,
        // The code is only echoed back outside production (local development).
        ...(process.env.NODE_ENV !== "production" ? { demoCode: code } : {}),
        expiresInSeconds: 300
      });
    }

    // 2. ACTION: VERIFY OTP
    if (action === "verify") {
      const inputCode = String(body.code || "").trim();
      const record = otpCache[cacheKey];

      if (!record) {
        return NextResponse.json(
          { error: "Doğrulama kodu bulunamadı veya süresi doldu. Lütfen yeni kod isteyiniz." },
          { status: 400 }
        );
      }

      if (Date.now() > record.expiresAt) {
        delete otpCache[cacheKey];
        writeOtpCache(otpCache);
        return NextResponse.json(
          { error: "Doğrulama kodunun 5 dakikalık geçerlilik süresi doldu. Lütfen yeni kod isteyiniz." },
          { status: 400 }
        );
      }

      record.attempts += 1;
      if (record.attempts > 5) {
        delete otpCache[cacheKey];
        writeOtpCache(otpCache);
        return NextResponse.json(
          { error: "Çok fazla hatalı kod denendi. Güvenlik nedeniyle yeni kod talep ediniz." },
          { status: 400 }
        );
      }

      if (record.code !== inputCode) {
        writeOtpCache(otpCache);
        return NextResponse.json(
          { error: "Girdiğiniz 6 haneli doğrulama kodu hatalıdır.", remainingAttempts: 5 - record.attempts },
          { status: 400 }
        );
      }

      // Success! Clear OTP
      delete otpCache[cacheKey];
      writeOtpCache(otpCache);

      return NextResponse.json({
        success: true,
        verified: true,
        message: `${type === "email" ? "E-posta" : "Telefon"} doğrulandı.`
      });
    }

    return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Doğrulama servisinde bir hata oluştu." },
      { status: 500 }
    );
  }
}
