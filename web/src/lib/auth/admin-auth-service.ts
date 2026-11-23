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
import { burnPasswordCheck, hashPassword, passwordHashNeedsUpgrade, verifyPassword } from "./crypto.ts";
import { D1AuthStore } from "./d1-store.ts";

const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_WINDOW_SECONDS = 15 * 60;
// Short base lock that doubles per extra failure (capped at the window), so the owner cannot be locked out for long.
const ADMIN_LOCK_SECONDS = 60;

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
    const result = await verifySignedSessionToken(token);
    if (!result.valid || !result.payload || !result.payload.sub) {
      return {
        status: 401,
        body: { authenticated: false, error: result.error || "Geçersiz oturum." },
      };
    }

    const admin = await new D1AuthStore().findAdminById(result.payload.sub);
    if (!admin || !admin.isActive || admin.tokenVersion !== (result.payload.tokenVersion ?? 0)) {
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

  if (!rawEmail || !rawEmail.includes("@") || !rawPassword) {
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

    const token = await createSignedSessionToken({
      role: "admin",
      sub: admin.id,
      email: admin.email,
      tokenVersion: admin.tokenVersion,
      issuedAt: now,
      expiresAt: now + DEFAULT_SESSION_DURATION_MS,
      boutiqueId: "b_misbetyy",
    });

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
  revokeAll: boolean
): Promise<AdminAuthResult> {
  if (revokeAll && token) {
    try {
      const verified = await verifySignedSessionToken(token);
      if (verified.valid && verified.payload?.sub) {
        await new D1AuthStore().bumpAdminTokenVersion(verified.payload.sub);
      }
    } catch (err) {
      console.error("[Admin Auth] Failed to revoke all sessions:", err);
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

  if (!currentPassword || !newPassword) {
    return {
      status: 400,
      body: { success: false, error: "Mevcut parola ve yeni parola alanları zorunludur." },
    };
  }

  if (
    newPassword.length < 10 ||
    !/[A-Z]/.test(newPassword) ||
    !/[a-z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    return {
      status: 400,
      body: {
        success: false,
        error: "Yeni parola en az 10 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.",
      },
    };
  }

  try {
    const verified = await verifySignedSessionToken(input.token);
    if (!verified.valid || !verified.payload?.sub) {
      return { status: 401, body: { success: false, error: "Geçersiz yönetici oturumu." } };
    }

    const store = new D1AuthStore();
    const admin = await store.findAdminById(verified.payload.sub);
    if (!admin || !admin.isActive || admin.tokenVersion !== (verified.payload.tokenVersion ?? 0)) {
      return { status: 401, body: { success: false, error: "Oturum geçersiz kılındı." } };
    }

    const currentValid = await verifyPassword(currentPassword, admin.passwordSalt, admin.passwordHash);
    if (!currentValid) {
      await store.writeAudit({
        event: "ADMIN_PASSWORD_CHANGE_FAILED",
        email: admin.email,
        ip: input.ip,
      });
      return { status: 401, body: { success: false, error: "Mevcut parola hatalı." } };
    }

    const { salt, hash } = await hashPassword(newPassword);
    const nextTokenVersion = await store.updateAdminPassword(admin.id, hash, salt);

    await store.writeAudit({
      event: "ADMIN_PASSWORD_CHANGED",
      email: admin.email,
      ip: input.ip,
    });

    const now = Date.now();
    const rotatedToken = await createSignedSessionToken({
      role: "admin",
      sub: admin.id,
      email: admin.email,
      tokenVersion: nextTokenVersion,
      issuedAt: now,
      expiresAt: now + DEFAULT_SESSION_DURATION_MS,
      boutiqueId: "b_misbetyy",
    });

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
