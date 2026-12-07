/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import {
  createSignedSessionToken,
  DEFAULT_SESSION_DURATION_MS,
  verifySignedSessionToken,
} from "../crypto-auth.ts";
import { logger } from "../../telemetry/logger.ts";
import {
  burnPasswordCheck,
  deriveKey,
  hashPassword,
  hmacHex,
  passwordHashNeedsUpgrade,
  randomOtpCode,
  safeEqualHex,
  verifyPassword,
} from "./crypto.ts";
import { adminPasswordResetEmail } from "./email-templates.ts";
import { D1AuthStore } from "./d1-store.ts";
import { ProductionMailer } from "./mailer.ts";
import type { Mailer } from "./types.ts";
import { getEnv, resolveAdminSessionSecret, resolveCustomerMasterSecret } from "../runtime-env.ts";

const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_WINDOW_SECONDS = 15 * 60;
// Short base lock that doubles per extra failure (capped at the window), so the owner cannot be locked out for long.
const ADMIN_LOCK_SECONDS = 60;

// Reset codes reuse the customer otp_codes table and hashing, under their own purpose so they never match a customer code.
const ADMIN_RESET_PURPOSE = "admin_reset";
const ADMIN_RESET_OTP_TTL_MS = 10 * 60 * 1000;
const ADMIN_RESET_OTP_MAX_ATTEMPTS = 5;
const ADMIN_RESET_RESEND_COOLDOWN_MS = 60 * 1000;
const ADMIN_RESET_EMAIL_MAX_REQUESTS = 5;
const ADMIN_RESET_IP_MAX_REQUESTS = 20;
const ADMIN_RESET_WINDOW_SECONDS = 60 * 60;
const ADMIN_RESET_LOCK_SECONDS = 15 * 60;
// Confirm calls are unauthenticated and each writes an audit row, so they are capped per IP as well.
const ADMIN_RESET_CONFIRM_IP_MAX_REQUESTS = 20;
// Keeps attacker-chosen addresses from growing the throttles and audit tables without bound.
const ADMIN_RESET_EMAIL_MAX_LENGTH = 254;
const ADMIN_RESET_REQUESTED_MESSAGE =
  "Bu e-posta yönetici hesabına aitse, kayıtlı kurtarma adresine 6 haneli kod gönderildi.";
const ADMIN_RESET_INVALID_CODE_MESSAGE = "Kod geçersiz veya süresi dolmuş. Yeni bir kod isteyiniz.";

export interface AdminResetDeps {
  // Defaults: the Resend-backed production mailer, the customer OTP master secret, and the wall clock.
  mailer?: Mailer;
  masterSecret?: string;
  now?: () => number;
}

const MAX_ADMIN_PASSWORD_LENGTH = 128;

function validateAdminNewPassword(password: string): string | null {
  if (password.length > MAX_ADMIN_PASSWORD_LENGTH) {
    return `Yeni parola en fazla ${MAX_ADMIN_PASSWORD_LENGTH} karakter olabilir.`;
  }
  if (password.length < 10 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Yeni parola en az 10 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.";
  }
  return null;
}

function adminResetCodeHash(masterSecret: string, email: string, code: string): string {
  return hmacHex(deriveKey(masterSecret, "otp"), `${email}:${ADMIN_RESET_PURPOSE}:${code}`);
}

function isThrottled(lockedUntil: number | null, now: number): boolean {
  return (lockedUntil ?? 0) > now;
}

export interface AdminAuthResult {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
  sessionToken?: string;
  maxAgeSeconds?: number;
  clearSession?: boolean;
}

export async function verifyAdminSessionFromToken(token?: string): Promise<AdminAuthResult> {
  if (!token) {
    return { status: 401, body: { authenticated: false } };
  }

  try {
    const result = await verifySignedSessionToken(token, resolveAdminSessionSecret());
    if (!result.valid || !result.payload || !result.payload.sub) {
      return {
        status: 401,
        body: { authenticated: false, error: result.error || "Geçersiz oturum." },
      };
    }

    const admin = await new D1AuthStore().findAdminById(result.payload.sub);
    if (
      !admin ||
      !admin.isActive ||
      typeof result.payload.tokenVersion !== "number" ||
      admin.tokenVersion !== result.payload.tokenVersion
    ) {
      return {
        status: 401,
        body: { authenticated: false, error: "Oturum geçersiz kılındı." },
      };
    }

    return {
      status: 200,
      body: {
        authenticated: true,
        expiresAt: result.payload.expiresAt,
        admin: {
          email: admin.email,
          fullName: admin.fullName,
          role: admin.role,
        },
      },
    };
  } catch (error) {
    console.error("[AdminAuth] session check failed:", error);
    return { status: 503, body: { authenticated: false, error: "Yönetici doğrulama servisi kullanılamıyor." } };
  }
}

export async function loginAdminWithPassword(input: {
  email: unknown;
  password: unknown;
  ip: string;
}): Promise<AdminAuthResult> {
  const now = Date.now();
  const store = new D1AuthStore();
  const rawEmail = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const rawPassword = typeof input.password === "string" ? input.password : "";

  if (
    !rawEmail ||
    !rawEmail.includes("@") ||
    rawEmail.length > ADMIN_RESET_EMAIL_MAX_LENGTH ||
    !rawPassword ||
    rawPassword.length > MAX_ADMIN_PASSWORD_LENGTH
  ) {
    return {
      status: 400,
      body: { success: false, error: "Yönetici e-posta adresi ve parola gereklidir." },
    };
  }

  const ipKey = `admin:login:ip:${input.ip}`;
  const emailKey = `admin:login:email:${rawEmail}`;

  try {
    const [ipThrottle, emailThrottle] = await Promise.all([
      store.getThrottle(ipKey),
      store.getThrottle(emailKey),
    ]);

    const lockedUntil = Math.max(ipThrottle?.lockedUntil ?? 0, emailThrottle?.lockedUntil ?? 0);
    if (lockedUntil > now) {
      const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
      return {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
        body: {
          success: false,
          error: `Çok fazla hatalı deneme yapıldı. Güvenlik nedeniyle erişim kilitlendi. Lütfen ${retryAfterSeconds} saniye sonra tekrar deneyiniz.`,
        },
      };
    }

    const admin = await store.findAdminByEmail(rawEmail);
    let isValid = false;

    if (admin && admin.isActive) {
      isValid = await verifyPassword(rawPassword, admin.passwordSalt, admin.passwordHash);
    } else {
      await burnPasswordCheck(rawPassword);
    }

    if (!isValid || !admin) {
      const [ipState, emailState] = await Promise.all([
        store.registerFailure(ipKey, ADMIN_MAX_ATTEMPTS * 2, ADMIN_WINDOW_SECONDS, ADMIN_LOCK_SECONDS),
        store.registerFailure(emailKey, ADMIN_MAX_ATTEMPTS, ADMIN_WINDOW_SECONDS, ADMIN_LOCK_SECONDS),
      ]);

      const maxLockedUntil = Math.max(ipState.lockedUntil ?? 0, emailState.lockedUntil ?? 0);
      const remainingAttempts = Math.max(0, ADMIN_MAX_ATTEMPTS - emailState.failures);
      const isLocked = maxLockedUntil > now;
      const retryAfterSeconds = isLocked
        ? Math.max(1, Math.ceil((maxLockedUntil - now) / 1000))
        : ADMIN_LOCK_SECONDS;

      await store.writeAudit({
        event: "ADMIN_LOGIN_FAILED",
        email: rawEmail,
        ip: input.ip,
        meta: { remainingAttempts, isLocked },
      });

      logger.trackAdminAction("ADMIN_LOGIN_FAILED", {
        ip: input.ip,
        email: rawEmail,
        remainingAttempts,
        isLocked,
      });

      if (isLocked) {
        return {
          status: 429,
          headers: { "Retry-After": String(retryAfterSeconds) },
          body: {
            success: false,
            error: `Çok fazla hatalı deneme yapıldı! Güvenlik nedeniyle panel ${retryAfterSeconds} saniye kilitlendi.`,
          },
        };
      }

      return {
        status: 401,
        body: {
          success: false,
          error: `E-posta veya parola hatalı! Kalan deneme hakkı: ${remainingAttempts}`,
        },
      };
    }

    if (passwordHashNeedsUpgrade(admin.passwordHash)) {
      // Re-hash a legacy password while the plaintext is available.
      const upgraded = await hashPassword(rawPassword);
      await store.upgradeAdminPasswordHash(admin.id, upgraded.hash, upgraded.salt);
    }

    await Promise.all([
      store.clearThrottle(ipKey),
      store.clearThrottle(emailKey),
      store.updateAdminLastLogin(admin.id),
      store.writeAudit({
        event: "ADMIN_LOGIN_SUCCESS",
        email: admin.email,
        ip: input.ip,
        meta: { role: admin.role },
      }),
    ]);

    const token = await createSignedSessionToken(
      {
        role: "admin",
        sub: admin.id,
        email: admin.email,
        tokenVersion: admin.tokenVersion,
        issuedAt: now,
        expiresAt: now + DEFAULT_SESSION_DURATION_MS,
        boutiqueId: "b_misbetyy",
      },
      resolveAdminSessionSecret()
    );

    logger.trackAdminAction("ADMIN_LOGIN_SUCCESS", { ip: input.ip, email: admin.email });

    return {
      status: 200,
      sessionToken: token,
      maxAgeSeconds: Math.floor(DEFAULT_SESSION_DURATION_MS / 1000),
      body: {
        success: true,
        message: "Yönetici girişi başarıyla doğrulandı.",
        admin: {
          email: admin.email,
          fullName: admin.fullName,
          role: admin.role,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Yönetici doğrulama servisi kullanılamıyor.";
    logger.error("ADMIN_AUTH_ERROR", { error: message, ip: input.ip });
    return {
      status: 503,
      body: { success: false, error: "Yönetici doğrulama servisi kullanılamıyor." },
    };
  }
}

export async function logoutAdminSession(
  token: string | undefined,
  _revokeAll: boolean = true
): Promise<AdminAuthResult> {
  if (token) {
    try {
      const verified = await verifySignedSessionToken(token, resolveAdminSessionSecret());
      if (verified.valid && verified.payload?.sub) {
        await new D1AuthStore().bumpAdminTokenVersion(verified.payload.sub);
      }
    } catch (err) {
      console.error("[Admin Auth] Failed to revoke sessions on logout:", err);
    }
  }

  logger.trackAdminAction("ADMIN_LOGOUT");

  return {
    status: 200,
    clearSession: true,
    body: {
      success: true,
      message: "Oturum başarıyla kapatıldı.",
    },
  };
}

export async function changeAdminPassword(input: {
  token?: string;
  currentPassword: unknown;
  newPassword: unknown;
  ip: string;
}): Promise<AdminAuthResult> {
  if (!input.token) {
    return { status: 401, body: { success: false, error: "Oturum doğrulanamadı." } };
  }

  const currentPassword = typeof input.currentPassword === "string" ? input.currentPassword : "";
  const newPassword = typeof input.newPassword === "string" ? input.newPassword : "";

  if (!currentPassword || !newPassword || currentPassword.length > MAX_ADMIN_PASSWORD_LENGTH) {
    return {
      status: 400,
      body: { success: false, error: "Mevcut parola ve yeni parola alanları zorunludur." },
    };
  }

  const passwordError = validateAdminNewPassword(newPassword);
  if (passwordError) {
    return { status: 400, body: { success: false, error: passwordError } };
  }

  try {
    const store = new D1AuthStore();
    const pwChangeIpKey = `admin:pwchange:ip:${input.ip}`;
    const existingThrottle = await store.getThrottle(pwChangeIpKey);
    const checkNow = Date.now();
    if (existingThrottle?.lockedUntil && existingThrottle.lockedUntil > checkNow) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existingThrottle.lockedUntil - checkNow) / 1000));
      return {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
        body: {
          success: false,
          error: `Çok fazla başarısız deneme yapıldı. Lütfen ${retryAfterSeconds} saniye sonra tekrar deneyiniz.`,
        },
      };
    }

    const verified = await verifySignedSessionToken(input.token, resolveAdminSessionSecret());
    if (!verified.valid || !verified.payload?.sub) {
      return { status: 401, body: { success: false, error: "Geçersiz yönetici oturumu." } };
    }

    const admin = await store.findAdminById(verified.payload.sub);
    if (!admin || !admin.isActive || admin.tokenVersion !== (verified.payload.tokenVersion ?? 0)) {
      return { status: 401, body: { success: false, error: "Oturum geçersiz kılındı." } };
    }

    const currentValid = await verifyPassword(currentPassword, admin.passwordSalt, admin.passwordHash);
    if (!currentValid) {
      await store.registerFailure(pwChangeIpKey, ADMIN_MAX_ATTEMPTS, ADMIN_WINDOW_SECONDS, ADMIN_LOCK_SECONDS);
      await store.writeAudit({
        event: "ADMIN_PASSWORD_CHANGE_FAILED",
        email: admin.email,
        ip: input.ip,
      });
      return { status: 401, body: { success: false, error: "Mevcut parola hatalı." } };
    }

    await store.clearThrottle(pwChangeIpKey);
    const { salt, hash } = await hashPassword(newPassword);
    const nextTokenVersion = await store.updateAdminPassword(admin.id, hash, salt);

    await store.writeAudit({
      event: "ADMIN_PASSWORD_CHANGED",
      email: admin.email,
      ip: input.ip,
    });

    const now = Date.now();
    const rotatedToken = await createSignedSessionToken(
      {
        role: "admin",
        sub: admin.id,
        email: admin.email,
        tokenVersion: nextTokenVersion,
        issuedAt: now,
        expiresAt: now + DEFAULT_SESSION_DURATION_MS,
        boutiqueId: "b_misbetyy",
      },
      resolveAdminSessionSecret()
    );

    logger.trackAdminAction("ADMIN_PASSWORD_CHANGED", { email: admin.email, ip: input.ip });

    return {
      status: 200,
      sessionToken: rotatedToken,
      maxAgeSeconds: Math.floor(DEFAULT_SESSION_DURATION_MS / 1000),
      body: {
        success: true,
        message: "Yönetici parolası güncellendi ve eski oturumlar sonlandırıldı.",
      },
    };
  } catch (error) {
    console.error("[AdminAuth] password change failed:", error);
    return { status: 503, body: { success: false, error: "Parola güncellenemedi." } };
  }
}

// Step 1 of the admin password reset. Always answers with the same generic message, so it never reveals whether the admin exists.
export async function requestAdminPasswordReset(
  input: { email: unknown; ip: string },
  deps: AdminResetDeps = {}
): Promise<AdminAuthResult> {
  const generic: AdminAuthResult = { status: 200, body: { success: true, message: ADMIN_RESET_REQUESTED_MESSAGE } };
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email.includes("@") || email.length > ADMIN_RESET_EMAIL_MAX_LENGTH) return generic;

  const now = (deps.now ?? Date.now)();
  const store = new D1AuthStore();
  try {
    const resetIpKey = `admin:reset:ip:${input.ip}`;
    const resetEmailKey = `admin:reset:email:${email}`;
    const [existingIpThrottle, existingEmailThrottle] = await Promise.all([
      store.getThrottle(resetIpKey),
      store.getThrottle(resetEmailKey),
    ]);
    if (isThrottled(existingIpThrottle?.lockedUntil ?? null, now) || isThrottled(existingEmailThrottle?.lockedUntil ?? null, now)) {
      return generic;
    }

    // Counted per IP and per submitted address, whether or not the admin exists. The +1 makes the (limit + 1)th request the first refused.
    const [ipState, emailState] = await Promise.all([
      store.registerFailure(resetIpKey, ADMIN_RESET_IP_MAX_REQUESTS + 1, ADMIN_RESET_WINDOW_SECONDS, ADMIN_RESET_LOCK_SECONDS),
      store.registerFailure(resetEmailKey, ADMIN_RESET_EMAIL_MAX_REQUESTS + 1, ADMIN_RESET_WINDOW_SECONDS, ADMIN_RESET_LOCK_SECONDS),
    ]);
    if (isThrottled(ipState.lockedUntil, now) || isThrottled(emailState.lockedUntil, now)) return generic;

    const admin = await store.findAdminByEmail(email);
    if (!admin || !admin.isActive) return generic;

    // The admin login address is not a real mailbox, so the code goes to the owner's recovery address.
    const recipient = getEnv("ADMIN_RECOVERY_EMAIL") || getEnv("ALERT_EMAIL");
    if (!recipient) {
      console.error("[AdminAuth] Password reset requested but ADMIN_RECOVERY_EMAIL and ALERT_EMAIL are both unset.");
      return generic;
    }

    const latest = await store.getLatestOtp(email, ADMIN_RESET_PURPOSE);
    if (latest && now - latest.createdAt < ADMIN_RESET_RESEND_COOLDOWN_MS) return generic;

    const code = randomOtpCode();
    const masterSecret = deps.masterSecret ?? resolveCustomerMasterSecret();
    await store.createOtp({
      email,
      purpose: ADMIN_RESET_PURPOSE,
      codeHash: adminResetCodeHash(masterSecret, email, code),
      expiresAt: now + ADMIN_RESET_OTP_TTL_MS,
    });
    await (deps.mailer ?? new ProductionMailer()).send(
      adminPasswordResetEmail(recipient, code, Math.round(ADMIN_RESET_OTP_TTL_MS / 60000))
    );

    await store.writeAudit({ event: "ADMIN_PASSWORD_RESET_REQUESTED", email, ip: input.ip });
    logger.trackAdminAction("ADMIN_PASSWORD_RESET_REQUESTED", { email, ip: input.ip });
  } catch (error) {
    // Still generic: a mail failure must not reveal that the admin exists.
    console.error("[AdminAuth] password reset request failed:", error);
  }
  return generic;
}

// Step 2 of the admin password reset: checks the emailed code, then sets the new password.
export async function confirmAdminPasswordReset(
  input: { email: unknown; code: unknown; newPassword: unknown; ip: string },
  deps: AdminResetDeps = {}
): Promise<AdminAuthResult> {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const newPassword = typeof input.newPassword === "string" ? input.newPassword : "";
  if (!email || email.length > ADMIN_RESET_EMAIL_MAX_LENGTH) {
    return { status: 400, body: { success: false, error: ADMIN_RESET_INVALID_CODE_MESSAGE } };
  }

  // Checked before the code is used, so a weak password does not burn the code.
  const passwordError = validateAdminNewPassword(newPassword);
  if (passwordError) {
    return { status: 400, body: { success: false, error: passwordError } };
  }

  const now = (deps.now ?? Date.now)();
  const store = new D1AuthStore();
  try {
    const confirmIpKey = `admin:reset:confirm:ip:${input.ip}`;
    const existingConfirmThrottle = await store.getThrottle(confirmIpKey);
    if (isThrottled(existingConfirmThrottle?.lockedUntil ?? null, now)) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existingConfirmThrottle!.lockedUntil! - now) / 1000));
      return {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
        body: { success: false, error: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyiniz." },
      };
    }

    // Checked before any audit write, so a locked IP costs no more than the throttle row.
    const ipState = await store.registerFailure(
      confirmIpKey,
      ADMIN_RESET_CONFIRM_IP_MAX_REQUESTS + 1,
      ADMIN_RESET_WINDOW_SECONDS,
      ADMIN_RESET_LOCK_SECONDS
    );
    if (isThrottled(ipState.lockedUntil, now)) {
      const retryAfterSeconds = Math.max(1, Math.ceil((ipState.lockedUntil! - now) / 1000));
      return {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
        body: { success: false, error: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyiniz." },
      };
    }
    const masterSecret = deps.masterSecret ?? resolveCustomerMasterSecret();
    const code = typeof input.code === "string" ? input.code.trim() : "";
    // Same rules as the customer OTP check: format, expiry, attempt cap, then constant-time compare.
    let codeValid = false;
    const otp = /^\d{6}$/.test(code) ? await store.getLatestOtp(email, ADMIN_RESET_PURPOSE) : null;
    if (otp && !otp.consumedAt && otp.expiresAt > now) {
      const attempts = await store.bumpOtpAttempts(otp.id);
      if (attempts > ADMIN_RESET_OTP_MAX_ATTEMPTS) {
        await store.consumeOtp(otp.id);
      } else if (safeEqualHex(otp.codeHash, adminResetCodeHash(masterSecret, email, code))) {
        codeValid = await store.consumeOtp(otp.id);
      }
    }

    const admin = await store.findAdminByEmail(email);
    if (!codeValid || !admin || !admin.isActive) {
      await store.writeAudit({ event: "ADMIN_PASSWORD_RESET_FAILED", email, ip: input.ip });
      return { status: 400, body: { success: false, error: ADMIN_RESET_INVALID_CODE_MESSAGE } };
    }

    const { salt, hash } = await hashPassword(newPassword);
    // updateAdminPassword bumps token_version, which ends every existing admin session.
    await store.updateAdminPassword(admin.id, hash, salt);
    await store.clearThrottle(`admin:login:email:${email}`);
    await store.writeAudit({ event: "ADMIN_PASSWORD_RESET", email, ip: input.ip });
    logger.trackAdminAction("ADMIN_PASSWORD_RESET", { email, ip: input.ip });

    return {
      status: 200,
      body: { success: true, message: "Yönetici parolası sıfırlandı. Yeni parolanızla giriş yapabilirsiniz." },
    };
  } catch (error) {
    console.error("[AdminAuth] password reset confirm failed:", error);
    return { status: 503, body: { success: false, error: "Parola sıfırlanamadı." } };
  }
}
