/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { getEnv, isProductionEnvironment, resolveCustomerMasterSecret } from "../runtime-env.ts";
import { verifyCaptcha } from "./captcha.ts";
import { deriveKey } from "./crypto.ts";
import { D1AuthStore } from "./d1-store.ts";
import { isCaptchaBypassAllowed, isTurnstileConfigured, verifyTurnstile } from "./turnstile.ts";
import type { AuthStore } from "./types.ts";

const INTERNAL_TOKEN_PREFIX = "internal:";

/**
 * Returns true only when self-hosted internal CAPTCHA mode is explicitly configured.
 */
export function isInternalCaptchaProvider(): boolean {
  return (
    getEnv("CAPTCHA_PROVIDER") === "internal" ||
    getEnv("NEXT_PUBLIC_CAPTCHA_PROVIDER") === "internal"
  );
}

/**
 * Returns true when GET /api/auth/captcha is allowed to issue a challenge.
 */
export function isInternalCaptchaChallengeRouteEnabled(): boolean {
  return !isProductionEnvironment() || isInternalCaptchaProvider();
}

/**
 * Extracts token + answer from either split fields or an encoded `internal:<token>:<answer>` string.
 */
export function parseInternalCaptchaInput(
  captchaToken: unknown,
  captchaAnswer?: unknown
): { token: string; answer: string } | null {
  if (typeof captchaToken !== "string") return null;
  const trimmedToken = captchaToken.trim();
  if (!trimmedToken) return null;

  if (trimmedToken.startsWith(INTERNAL_TOKEN_PREFIX)) {
    const rest = trimmedToken.slice(INTERNAL_TOKEN_PREFIX.length);
    const sepIndex = rest.lastIndexOf(":");
    if (sepIndex <= 0) return null;
    const token = rest.slice(0, sepIndex).trim();
    const answer = rest.slice(sepIndex + 1).trim();
    return token && answer ? { token, answer } : null;
  }

  const trimmedAnswer = typeof captchaAnswer === "string" || typeof captchaAnswer === "number"
    ? String(captchaAnswer).trim()
    : "";
  if (!trimmedAnswer) return null;
  return { token: trimmedToken, answer: trimmedAnswer };
}

/**
 * Verifies a single-use internal CAPTCHA challenge against the configured AuthStore.
 */
export async function verifyInternalCaptchaSubmission(params: {
  captchaKey: string;
  store: AuthStore;
  nowMs: number;
  captchaToken: unknown;
  captchaAnswer?: unknown;
}): Promise<boolean> {
  const parsed = parseInternalCaptchaInput(params.captchaToken, params.captchaAnswer);
  if (!parsed) return false;
  return verifyCaptcha(params.captchaKey, params.store, params.nowMs, parsed.token, parsed.answer);
}

/**
 * Verifies human check on admin login/reset routes using internal CAPTCHA when configured, or Cloudflare Turnstile.
 */
export async function verifyAdminHumanCheck(params: {
  captchaToken: unknown;
  captchaAnswer?: unknown;
  expectedAction: string;
  ip: string;
}): Promise<boolean> {
  if (isInternalCaptchaProvider()) {
    if (isCaptchaBypassAllowed() && !params.captchaToken && !params.captchaAnswer) {
      return true;
    }
    const captchaKey = deriveKey(resolveCustomerMasterSecret(), "captcha");
    return verifyInternalCaptchaSubmission({
      captchaKey,
      store: new D1AuthStore(),
      nowMs: Date.now(),
      captchaToken: params.captchaToken,
      captchaAnswer: params.captchaAnswer,
    });
  }

  if ((isProductionEnvironment() || isTurnstileConfigured()) && !isCaptchaBypassAllowed()) {
    return verifyTurnstile(params.captchaToken, params.expectedAction, params.ip);
  }

  return true;
}
