/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export interface TurnstileVerifyResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
  action?: string;
  cdata?: string;
}

export function isTurnstileConfigured(): boolean {
  const secret = process.env.TURNSTILE_SECRET_KEY || process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  return typeof secret === "string" && secret.trim().length > 0;
}

export async function verifyTurnstile(
  token: unknown,
  expectedAction?: string,
  remoteIp?: string
): Promise<boolean> {
  if (typeof token !== "string" || !token.trim()) {
    return false;
  }

  const secret = (process.env.TURNSTILE_SECRET_KEY || process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY)?.trim();

  // If secret key is not yet configured, allow gracefully to prevent site lockout during setup.
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[Cloudflare Turnstile] TURNSTILE_SECRET_KEY is not configured; skipping verification in non-production/setup mode.");
    }
    return true;
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secret);
    formData.append("response", token.trim());
    if (remoteIp && remoteIp !== "unknown") {
      formData.append("remoteip", remoteIp);
    }

    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.error(`[Cloudflare Turnstile] siteverify returned HTTP status ${response.status}`);
      return false;
    }

    const data = (await response.json()) as TurnstileVerifyResponse;

    if (!data.success) {
      console.warn("[Cloudflare Turnstile] Verification failed with error codes:", data["error-codes"]);
      return false;
    }

    if (expectedAction && data.action && data.action !== expectedAction) {
      console.warn(`[Cloudflare Turnstile] Action mismatch: expected "${expectedAction}", got "${data.action}".`);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[Cloudflare Turnstile] Error verifying token with Cloudflare siteverify:", error);
    return false;
  }
}
