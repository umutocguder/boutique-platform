/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { ADMIN_COOKIE_NAME, verifySignedSessionToken } from "./crypto-auth.ts";
import { D1AuthStore } from "./auth/d1-store.ts";
import { resolveAdminSessionSecret } from "./runtime-env.ts";

export async function isAdminRequest(request: {
  cookies: { get(name: string): { value: string } | undefined };
}): Promise<boolean> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    const result = await verifySignedSessionToken(token, resolveAdminSessionSecret());
    if (!result.valid || !result.payload || result.payload.role !== "admin") {
      return false;
    }
    if (!result.payload.sub) {
      return false;
    }
    const admin = await new D1AuthStore().findAdminById(result.payload.sub);
    if (!admin || !admin.isActive) {
      return false;
    }
    return admin.tokenVersion === (result.payload.tokenVersion ?? 0);
  } catch {
    return false;
  }
}
