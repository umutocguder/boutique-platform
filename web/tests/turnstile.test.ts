/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert";
import { isTurnstileConfigured, verifyTurnstile } from "../src/lib/auth/turnstile.ts";

test("Turnstile: rejects missing, empty, or non-string tokens", async () => {
  assert.strictEqual(await verifyTurnstile(undefined), false);
  assert.strictEqual(await verifyTurnstile(""), false);
  assert.strictEqual(await verifyTurnstile("   "), false);
  assert.strictEqual(await verifyTurnstile(12345), false);
});

test("Turnstile: unconfigured secret key gracefully permits tokens during setup", async () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalCfSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  try {
    assert.strictEqual(isTurnstileConfigured(), false);
    const result = await verifyTurnstile("any-client-token", "login");
    assert.strictEqual(result, true);
  } finally {
    if (originalSecret) process.env.TURNSTILE_SECRET_KEY = originalSecret;
    if (originalCfSecret) process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = originalCfSecret;
  }
});

test("Turnstile: verifies token with Cloudflare siteverify response and handles action checks", async () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalFetch = globalThis.fetch;
  process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";

  try {
    // 1. Successful verification
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: "login",
          hostname: "missbetyy.com",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyTurnstile("valid-turnstile-token", "login", "127.0.0.1"), true);

    // 2. Action mismatch rejection
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: "register",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyTurnstile("action-mismatch-token", "login"), false);

    // 3. Cloudflare returned success: false
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          "error-codes": ["invalid-input-response"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    assert.strictEqual(await verifyTurnstile("invalid-token", "login"), false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret) {
      process.env.TURNSTILE_SECRET_KEY = originalSecret;
    } else {
      delete process.env.TURNSTILE_SECRET_KEY;
    }
  }
});
