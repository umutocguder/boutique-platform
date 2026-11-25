/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { getEnv, isProductionEnvironment } from "../runtime-env.ts";

export interface TurnstileVerifyResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
  action?: string;
  cdata?: string;
}

export function isTurnstileConfigured(): boolean {
  const secret = getEnv("TURNSTILE_SECRET_KEY") || getEnv("CLOUDFLARE_TURNSTILE_SECRET_KEY");
  return Boolean(secret);
}

// Local development only: the bypass needs an explicit flag and is refused in production.
export function isCaptchaBypassAllowed(): boolean {
  return getEnv("ALLOW_CAPTCHA_BYPASS") === "1" && !isProductionEnvironment();
}

// Hostnames the widget may be solved on: the production site, its NEXT_PUBLIC_SITE_URL host, and localhost outside production.
function allowedTurnstileHostnames(): string[] {
  const hosts = new Set<string>(["missbetyy.com", "www.missbetyy.com"]);
  try {
    const siteHost = new URL(getEnv("NEXT_PUBLIC_SITE_URL") || "").hostname;
    if (siteHost) hosts.add(siteHost.toLowerCase());
  } catch {
    // An unset or malformed site URL leaves only the production hosts.
  }
  if (!isProductionEnvironment()) {
    hosts.add("localhost");
    hosts.add("127.0.0.1");
    // Cloudflare's published test secret keys always report this hostname.
    hosts.add("example.com");
  }
  return [...hosts];
}

export async function verifyTurnstile(
  token: unknown,
  expectedAction?: string,
  remoteIp?: string
): Promise<boolean> {
  if (typeof token !== "string" || !token.trim()) {
    return false;
  }

  const secret = getEnv("TURNSTILE_SECRET_KEY") || getEnv("CLOUDFLARE_TURNSTILE_SECRET_KEY");

  if (!secret) {
    if (isCaptchaBypassAllowed()) {
      console.warn("[Cloudflare Turnstile] ALLOW_CAPTCHA_BYPASS=1 with no secret; skipping verification (development only).");
      return true;
    }
    console.error("[Cloudflare Turnstile] Secret key is not configured; failing closed.");
    return false;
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

    // The site key is public, so a token solved on another page would also verify without this check.
    if (!allowedTurnstileHostnames().includes(String(data.hostname || "").toLowerCase())) {
      console.warn(`[Cloudflare Turnstile] Hostname mismatch: "${data.hostname}" is not a site host.`);
      return false;
    }

    // Cloudflare's test keys return no action, so an absent action passes only outside production.
    const actionMissingInTest = !data.action && !isProductionEnvironment();
    if (expectedAction && data.action !== expectedAction && !actionMissingInTest) {
      console.warn(
        `[Cloudflare Turnstile] Action mismatch: expected "${expectedAction}", got "${data.action}".`
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error("[Cloudflare Turnstile] Error verifying token with Cloudflare siteverify:", error);
    return false;
  }
}
