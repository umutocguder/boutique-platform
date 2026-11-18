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
  const state = await new D1AuthStore().registerFailure(
    `checkout:${scope}:ip:${ip}`,
    maxRequests,
    windowSeconds,
    windowSeconds
  );
  return state.lockedUntil !== null && state.lockedUntil > Date.now();
}
