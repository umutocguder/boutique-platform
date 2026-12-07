/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

/**
 * Sanitizes arbitrary text inputs by stripping potentially malicious HTML tags and script injections.
 */
export function sanitizeInput(input: string): string {
  if (!input) return "";
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/**
 * Validates whether a given URL is safe to open (prevents javascript: or data: phishing URIs).
 * Specifically verifies http/https protocols and checks if it belongs to legitimate domains.
 */
export function isSafeExternalUrl(url?: string | null, allowedDomains?: string[]): boolean {
  if (!url || typeof url !== "string") return false;

  const trimmed = url.trim();
  // Reject harmful protocols immediately
  if (/^(javascript:|data:|vbscript:)/i.test(trimmed)) {
    return false;
  }
  // Protocol-relative and backslash variants ("//x", "/\x", "\\x") leave the site in browsers.
  if (/^[\\/][\\/]/.test(trimmed) || trimmed.startsWith("\\")) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }

    if (allowedDomains && allowedDomains.length > 0) {
      const hostname = parsed.hostname.toLowerCase();
      return allowedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
    }

    return true;
  } catch {
    // Relative paths are acceptable if starting with / (control characters would be stripped by browsers)
    return trimmed.startsWith("/") && !/[\x00-\x1f\x7f\\]/.test(trimmed) && !trimmed.startsWith("//");
  }
}

/**
 * Validates Shopier checkout URLs to ensure they point strictly to legitimate shopier.com endpoints.
 */
export function isValidShopierUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  return isSafeExternalUrl(url, ["shopier.com"]);
}

const SAFE_RASTER_DATA_IMAGE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

// Validates product/banner image URLs: HTTPS, relative /path (not // or /\ or control chars), or safe raster data URLs (blocks SVG/HTML).
export function isSafeImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || /[\u0000-\u001f\u007f\\]/.test(trimmed)) return false;
  if (SAFE_RASTER_DATA_IMAGE.test(trimmed)) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Rate limiting / lockout tracker for Admin PIN attempts.
 */
export interface PinLockoutState {
  failedAttempts: number;
  lockedUntil: number | null; // epoch timestamp
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 3 * 60 * 1000; // 3 minutes lockout

export function verifyAdminPinWithLockout(
  enteredPin: string,
  correctPin: string,
  currentState: PinLockoutState
): { success: boolean; state: PinLockoutState; message?: string } {
  const now = Date.now();

  // Check if currently locked
  if (currentState.lockedUntil && currentState.lockedUntil > now) {
    const remainingSeconds = Math.ceil((currentState.lockedUntil - now) / 1000);
    return {
      success: false,
      state: currentState,
      message: `Çok fazla hatalı deneme yapıldı. Lütfen ${remainingSeconds} saniye bekleyiniz.`
    };
  }

  // Check PIN
  if (enteredPin === correctPin) {
    return {
      success: true,
      state: { failedAttempts: 0, lockedUntil: null }
    };
  }

  // Failed attempt
  const newAttempts = currentState.failedAttempts + 1;
  if (newAttempts >= MAX_FAILED_ATTEMPTS) {
    return {
      success: false,
      state: {
        failedAttempts: newAttempts,
        lockedUntil: now + LOCKOUT_DURATION_MS
      },
      message: `5 hatalı deneme yapıldı! Güvenlik nedeniyle panel 3 dakika süreyle kilitlendi.`
    };
  }

  return {
    success: false,
    state: {
      failedAttempts: newAttempts,
      lockedUntil: null
    },
    message: `Hatalı PIN kodu. Kalan deneme hakkı: ${MAX_FAILED_ATTEMPTS - newAttempts}`
  };
}
