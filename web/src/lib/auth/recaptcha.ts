/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export interface RecaptchaVerifyResponse {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export function isRecaptchaConfigured(): boolean {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  return typeof secret === "string" && secret.trim().length > 0;
}

export async function verifyRecaptcha(
  token: unknown,
  expectedAction?: string,
  remoteIp?: string
): Promise<boolean> {
  if (typeof token !== "string" || !token.trim()) {
    return false;
  }

  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();

  // If secret key is not yet configured, allow gracefully to prevent site lockout during setup.
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[reCAPTCHA] RECAPTCHA_SECRET_KEY is not configured; skipping verification in non-production/setup mode.");
    }
    return true;
  }

  try {
    const params = new URLSearchParams({
      secret,
      response: token.trim(),
    });

    if (remoteIp && remoteIp !== "unknown") {
      params.append("remoteip", remoteIp);
    }

    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.error(`[reCAPTCHA] Google siteverify returned HTTP status ${response.status}`);
      return false;
    }

    const data = (await response.json()) as RecaptchaVerifyResponse;

    if (!data.success) {
      console.warn("[reCAPTCHA] Verification failed with error codes:", data["error-codes"]);
      return false;
    }

    const minScore = Number(process.env.RECAPTCHA_MIN_SCORE || "0.5");
    if (typeof data.score === "number" && data.score < minScore) {
      console.warn(`[reCAPTCHA] Score ${data.score} is below threshold ${minScore} (possible bot).`);
      return false;
    }

    if (expectedAction && data.action && data.action !== expectedAction) {
      console.warn(`[reCAPTCHA] Action mismatch: expected "${expectedAction}", got "${data.action}".`);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[reCAPTCHA] Error verifying token with Google siteverify:", error);
    return false;
  }
}
