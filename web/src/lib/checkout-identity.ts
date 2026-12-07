/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { NextRequest } from "next/server";
import { getAuthService, getSessionTokenFromRequest } from "./auth/runtime.ts";

// The verified account behind the session cookie, or null for guests. Body fields are never trusted for identity.
export async function resolveCheckoutCustomer(
  request: NextRequest
): Promise<{ id: string; email: string; phone?: string } | null> {
  const token = getSessionTokenFromRequest(request);
  if (!token) return null;
  try {
    const meResult = await getAuthService().me(token);
    const customer = meResult.status === 200
      ? (meResult.body.customer as { id?: string; email?: string; phone?: string } | null)
      : null;
    if (!customer?.id || !customer.email) return null;
    return {
      id: customer.id,
      email: customer.email.trim(),
      ...(customer.phone ? { phone: customer.phone.trim() } : {}),
    };
  } catch {
    return null;
  }
}
