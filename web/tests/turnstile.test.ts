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

test("Turnstile: missing secret fails closed unless ALLOW_CAPTCHA_BYPASS=1 and not production", async () => {
  const saved = {
    secret: process.env.TURNSTILE_SECRET_KEY,
    cfSecret: process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY,
    bypass: process.env.ALLOW_CAPTCHA_BYPASS,
    nodeEnv: process.env.NODE_ENV,
  };
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  delete process.env.ALLOW_CAPTCHA_BYPASS;
  delete process.env.NODE_ENV;
  try {
    assert.strictEqual(isTurnstileConfigured(), false);
    assert.strictEqual(await verifyTurnstile("any-client-token", "login"), false);

    process.env.ALLOW_CAPTCHA_BYPASS = "1";
    assert.strictEqual(await verifyTurnstile("any-client-token", "login"), true);

    process.env.NODE_ENV = "production";
    assert.strictEqual(await verifyTurnstile("any-client-token", "login"), false);
  } finally {
    const restore = (key: string, value: string | undefined) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restore("TURNSTILE_SECRET_KEY", saved.secret);
    restore("CLOUDFLARE_TURNSTILE_SECRET_KEY", saved.cfSecret);
    restore("ALLOW_CAPTCHA_BYPASS", saved.bypass);
    restore("NODE_ENV", saved.nodeEnv);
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

test("Turnstile: rejects tokens solved on another hostname or without an action", async () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalFetch = globalThis.fetch;
  process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
  const respond = (body: Record<string, unknown>) => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ success: true, ...body }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
  };

  try {
    respond({ action: "login", hostname: "evil.example.net" });
    assert.strictEqual(await verifyTurnstile("relayed-token", "login"), false);

    // Production rejects a token without an action; local runs accept it because Cloudflare test keys omit it.
    const originalNodeEnv = process.env.NODE_ENV;
    respond({ hostname: "missbetyy.com" });
    try {
      process.env.NODE_ENV = "production";
      assert.strictEqual(await verifyTurnstile("no-action-token", "login"), false);
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
    }
    assert.strictEqual(await verifyTurnstile("no-action-token", "login"), true);

    // Cloudflare test keys report example.com; accepted locally, never in production.
    respond({ action: "login", hostname: "example.com" });
    assert.strictEqual(await verifyTurnstile("test-key-token", "login"), true);
    try {
      process.env.NODE_ENV = "production";
      assert.strictEqual(await verifyTurnstile("test-key-token", "login"), false);
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret) process.env.TURNSTILE_SECRET_KEY = originalSecret;
    else delete process.env.TURNSTILE_SECRET_KEY;
  }
});
