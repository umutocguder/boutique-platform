-- Created by 11Hopem
-- Copyright (c) 2026 11hopem. All rights reserved.
-- Customer accounts, e-mail OTP codes, brute-force throttling and auth audit log

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    email_verified_at TIMESTAMPTZ,
    saved_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
    token_version INTEGER NOT NULL DEFAULT 0,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT customers_email_lowercase CHECK (email = lower(email))
);

CREATE UNIQUE INDEX IF NOT EXISTS customers_email_key ON customers (email);

CREATE TABLE IF NOT EXISTS email_otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS email_otps_lookup ON email_otps (email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS auth_throttle (
    key TEXT PRIMARY KEY,
    failures INTEGER NOT NULL DEFAULT 0,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS captcha_used (
    nonce TEXT PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_audit_log (
    id BIGSERIAL PRIMARY KEY,
    event TEXT NOT NULL,
    email TEXT,
    ip TEXT,
    meta JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS auth_audit_log_created ON auth_audit_log (created_at DESC);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_throttle ENABLE ROW LEVEL SECURITY;
ALTER TABLE captcha_used ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON customers, email_otps, auth_throttle, captcha_used, auth_audit_log FROM anon, authenticated;
REVOKE ALL ON SEQUENCE auth_audit_log_id_seq FROM anon, authenticated;

CREATE OR REPLACE FUNCTION auth_register_failure(
    p_key TEXT,
    p_max_failures INTEGER,
    p_window_seconds INTEGER,
    p_lock_seconds INTEGER
) RETURNS TABLE (out_failures INTEGER, out_locked_until TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
BEGIN
    INSERT INTO auth_throttle AS t (key, failures, window_started_at, locked_until)
    VALUES (p_key, 1, v_now, NULL)
    ON CONFLICT (key) DO UPDATE SET
        failures = CASE
            WHEN t.window_started_at < v_now - make_interval(secs => p_window_seconds) THEN 1
            ELSE t.failures + 1
        END,
        window_started_at = CASE
            WHEN t.window_started_at < v_now - make_interval(secs => p_window_seconds) THEN v_now
            ELSE t.window_started_at
        END,
        locked_until = t.locked_until;

    UPDATE auth_throttle t
    SET locked_until = v_now + make_interval(secs => p_lock_seconds)
    WHERE t.key = p_key AND t.failures >= p_max_failures;

    RETURN QUERY SELECT t.failures, t.locked_until FROM auth_throttle t WHERE t.key = p_key;
END;
$$;

REVOKE ALL ON FUNCTION auth_register_failure(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION auth_register_failure(TEXT, INTEGER, INTEGER, INTEGER) TO service_role;
