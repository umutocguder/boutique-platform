/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthService, getRequestIp, toNextResponse } from "@/lib/auth/runtime";
import { D1AuthStore } from "@/lib/auth/d1-store";
import { ProductionMailer, MAIL_RELAY_MAX_SKEW_MS, computeMailRelaySignature } from "@/lib/auth/mailer";
import { safeEqualHex } from "@/lib/auth/crypto";
import { getEnv, isProductionEnvironment } from "@/lib/runtime-env";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.action === "relay_mail") {
      if (isProductionEnvironment()) {
        return NextResponse.json({ success: false, error: "Relay disabled in production" }, { status: 403 });
      }
      const relaySecret = getEnv("MAIL_RELAY_SECRET") || "";
      if (!relaySecret || typeof body.to !== "string" || typeof body.subject !== "string" || typeof body.text !== "string") {
        return NextResponse.json({ success: false, error: "Invalid relay request" }, { status: 400 });
      }
      const html = typeof body.html === "string" ? body.html : body.text;
      const timestamp = Number(body.timestamp);
      if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > MAIL_RELAY_MAX_SKEW_MS) {
        return NextResponse.json({ success: false, error: "Stale relay request" }, { status: 403 });
      }
      const expectedSig = computeMailRelaySignature(body.to, body.subject, body.text, html, timestamp, relaySecret);
      if (typeof body.signature !== "string" || !safeEqualHex(body.signature, expectedSig)) {
        return NextResponse.json({ success: false, error: "Unauthorized relay" }, { status: 403 });
      }
      const freshNonce = await new D1AuthStore().markCaptchaUsed(
        `relay:${expectedSig}`,
        timestamp + MAIL_RELAY_MAX_SKEW_MS
      );
      if (!freshNonce) {
        return NextResponse.json({ success: false, error: "Replayed relay request" }, { status: 403 });
      }
      const mailer = new ProductionMailer();
      await mailer.send(
        {
          to: body.to,
          subject: body.subject,
          text: body.text,
          html,
        },
        { skipRelay: true }
      );
      return NextResponse.json({ success: true });
    }

    const ip = getRequestIp(request);
    const email = body.email ?? body.identifier;

    if (body.action === "verify") {
      const result = await getAuthService().verifyEmail({
        email,
        code: body.code ?? body.otpCode,
        ip,
      });
      return toNextResponse(result);
    }

    const purpose = body.purpose === "verify_email" ? "verify_email" : "reset_password";
    const result =
      purpose === "verify_email"
        ? await getAuthService().resendCode({
            email,
            captchaToken: body.captchaToken,
            captchaAnswer: body.captchaAnswer,
            website: body.website,
            ip,
          })
        : await getAuthService().forgotPassword({
            email,
            captchaToken: body.captchaToken,
            captchaAnswer: body.captchaAnswer,
            website: body.website,
            ip,
          });
    return toNextResponse(result, email);
  } catch {
    return NextResponse.json(
      { success: false, error: "Doğrulama servisinde bir hata oluştu." },
      { status: 500 }
    );
  }
}
