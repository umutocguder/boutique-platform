/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

interface RateLimitRecord {
  failedAttempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

const rateLimitMap = new Map<string, RateLimitRecord>();

export const RATE_LIMIT_CONFIG = {
  maxFailedAttempts: 5,
  windowDurationMs: 15 * 60 * 1000, // 15 minutes window
  lockoutDurationMs: 15 * 60 * 1000, // 15 minutes lockout
};

/**
 * Checks if the given IP address is currently locked out or has exceeded limits.
 */
export function checkRateLimit(ip: string): {
  allowed: boolean;
  remainingAttempts: number;
  lockedUntil: number | null;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  cleanupOldEntries(now);

  const record = rateLimitMap.get(ip);
  if (!record) {
    return {
      allowed: true,
      remainingAttempts: RATE_LIMIT_CONFIG.maxFailedAttempts,
      lockedUntil: null,
    };
  }

  // Check if locked
  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    return {
      allowed: false,
      remainingAttempts: 0,
      lockedUntil: record.lockedUntil,
      retryAfterSeconds,
    };
  }

  // If lockout expired or window elapsed, reset
  if (record.lockedUntil && record.lockedUntil <= now) {
    rateLimitMap.delete(ip);
    return {
      allowed: true,
      remainingAttempts: RATE_LIMIT_CONFIG.maxFailedAttempts,
      lockedUntil: null,
    };
  }

  // If last attempt was older than the window, reset
  if (now - record.lastAttemptAt > RATE_LIMIT_CONFIG.windowDurationMs) {
    rateLimitMap.delete(ip);
    return {
      allowed: true,
      remainingAttempts: RATE_LIMIT_CONFIG.maxFailedAttempts,
      lockedUntil: null,
    };
  }

  const remaining = Math.max(0, RATE_LIMIT_CONFIG.maxFailedAttempts - record.failedAttempts);
  return {
    allowed: record.failedAttempts < RATE_LIMIT_CONFIG.maxFailedAttempts,
    remainingAttempts: remaining,
    lockedUntil: null,
  };
}

/**
 * Records a failed attempt for the given IP address.
 */
export function recordFailedAttempt(ip: string): {
  isLocked: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const record = rateLimitMap.get(ip) || {
    failedAttempts: 0,
    lockedUntil: null,
    lastAttemptAt: now,
  };

  record.failedAttempts += 1;
  record.lastAttemptAt = now;

  if (record.failedAttempts >= RATE_LIMIT_CONFIG.maxFailedAttempts) {
    record.lockedUntil = now + RATE_LIMIT_CONFIG.lockoutDurationMs;
    rateLimitMap.set(ip, record);
    return {
      isLocked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(RATE_LIMIT_CONFIG.lockoutDurationMs / 1000),
    };
  }

  rateLimitMap.set(ip, record);
  return {
    isLocked: false,
    remainingAttempts: RATE_LIMIT_CONFIG.maxFailedAttempts - record.failedAttempts,
  };
}

/**
 * Resets rate limit for an IP address upon successful authentication.
 */
export function resetRateLimit(ip: string): void {
  rateLimitMap.delete(ip);
}

/**
 * Cleans up stale rate limit entries older than the sliding window.
 */
function cleanupOldEntries(now: number): void {
  // Only cleanup occasionally if map size exceeds 50
  if (rateLimitMap.size < 50) return;

  for (const [ip, record] of rateLimitMap.entries()) {
    if (
      (!record.lockedUntil || record.lockedUntil <= now) &&
      now - record.lastAttemptAt > RATE_LIMIT_CONFIG.windowDurationMs
    ) {
      rateLimitMap.delete(ip);
    }
  }
}
