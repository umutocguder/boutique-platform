/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { D1AuthStore } from "./auth/d1-store.ts";

// Per-IP throttle for public checkout endpoints. Reuses the D1 throttles table, so every Worker isolate shares the count.
export async function isCheckoutRequestThrottled(
  scope: string,
  ip: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  const store = new D1AuthStore();
  const key = `checkout:${scope}:ip:${ip}`;
  const current = await store.getThrottle(key);
  if (current?.lockedUntil && current.lockedUntil > Date.now()) {
    return true;
  }
  const state = await store.registerFailure(
    key,
    maxRequests,
    windowSeconds,
    windowSeconds
  );
  return state.lockedUntil !== null && state.lockedUntil > Date.now();
}
