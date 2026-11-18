/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { hmacHex, randomId, safeEqualHex } from "./crypto.ts";
import type { AuthStore } from "./types.ts";

const CAPTCHA_TTL_MS = 5 * 60 * 1000;

export interface CaptchaChallenge {
  token: string;
  question: string;
}

export function issueCaptcha(key: string, nowMs: number): CaptchaChallenge {
  const nonce = randomId(12);
  const expiresAt = nowMs + CAPTCHA_TTL_MS;
  const operator = crypto.randomInt(0, 3);
  let left = crypto.randomInt(3, 20);
  let right = crypto.randomInt(2, 10);
  let answer: number;
  let symbol: string;

  if (operator === 0) {
    answer = left + right;
    symbol = "+";
  } else if (operator === 1) {
    if (right > left) {
      [left, right] = [right, left];
    }
    answer = left - right;
    symbol = "-";
  } else {
    right = crypto.randomInt(2, 7);
    left = crypto.randomInt(2, 10);
    answer = left * right;
    symbol = "×";
  }

  const signature = hmacHex(key, `${nonce}.${expiresAt}.${answer}`);
  return { token: `${nonce}.${expiresAt}.${signature}`, question: `${left} ${symbol} ${right}` };
}

export async function verifyCaptcha(
  key: string,
  store: AuthStore,
  nowMs: number,
  token: unknown,
  answer: unknown
): Promise<boolean> {
  if (typeof token !== "string" || token.length > 256) return false;
  const normalizedAnswer = String(answer ?? "").trim();
  if (!/^-?\d{1,4}$/.test(normalizedAnswer)) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [nonce, expiresRaw, signature] = parts;
  const expiresAt = Number(expiresRaw);
  if (!/^[a-f0-9]{24}$/.test(nonce) || !Number.isFinite(expiresAt) || expiresAt <= nowMs) return false;

  // Verify the signature before recording the nonce, so forged tokens cannot fill captcha_used.
  const expected = hmacHex(key, `${nonce}.${expiresAt}.${Number(normalizedAnswer)}`);
  if (!safeEqualHex(signature, expected)) return false;
  return store.markCaptchaUsed(nonce, expiresAt);
}
