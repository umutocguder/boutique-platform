/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert";
import { isRecaptchaConfigured, verifyRecaptcha } from "../src/lib/auth/recaptcha.ts";

test("reCAPTCHA: rejects missing, empty, or non-string tokens", async () => {
  assert.strictEqual(await verifyRecaptcha(undefined), false);
  assert.strictEqual(await verifyRecaptcha(""), false);
  assert.strictEqual(await verifyRecaptcha("   "), false);
  assert.strictEqual(await verifyRecaptcha(12345), false);
});

test("reCAPTCHA: unconfigured secret key gracefully permits tokens during setup", async () => {
  const originalSecret = process.env.RECAPTCHA_SECRET_KEY;
  delete process.env.RECAPTCHA_SECRET_KEY;
  try {
    assert.strictEqual(isRecaptchaConfigured(), false);
    const result = await verifyRecaptcha("any-client-token", "login");
    assert.strictEqual(result, true);
  } finally {
    if (originalSecret) {
      process.env.RECAPTCHA_SECRET_KEY = originalSecret;
    }
  }
});

test("reCAPTCHA: verifies token with Google siteverify response and handles score/action checks", async () => {
  const originalSecret = process.env.RECAPTCHA_SECRET_KEY;
  const originalFetch = globalThis.fetch;
  process.env.RECAPTCHA_SECRET_KEY = "test-secret-key-12345";

  try {
    // 1. Successful verification with high score
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          score: 0.9,
          action: "login",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyRecaptcha("valid-token", "login", "127.0.0.1"), true);

    // 2. Low score bot rejection (score < 0.5)
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          score: 0.2,
          action: "login",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyRecaptcha("bot-token", "login"), false);

    // 3. Action mismatch rejection
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          score: 0.9,
          action: "register",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyRecaptcha("action-mismatch-token", "login"), false);

    // 4. Google returned success: false
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          "error-codes": ["invalid-input-response"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyRecaptcha("invalid-token", "login"), false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret) {
      process.env.RECAPTCHA_SECRET_KEY = originalSecret;
    } else {
      delete process.env.RECAPTCHA_SECRET_KEY;
    }
  }
});
