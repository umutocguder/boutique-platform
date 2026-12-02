/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useMemo, memo } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import { ShieldCheck } from "lucide-react";

interface TurnstileWidgetProps {
  id?: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  onVerify: (token: string) => void;
  onExpire?: () => void;
}

export const TurnstileWidget = memo(function TurnstileWidget({
  id,
  action = "login",
  theme = "light",
  onVerify,
  onExpire,
}: TurnstileWidgetProps) {

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim();

  const options = useMemo(
    () => ({
      action,
      theme,
      size: "normal" as const,
      retry: "auto" as const,
      // A token that expires while the form is open is renewed instead of leaving a dead "verified" box.
      refreshExpired: "auto" as const,
    }),
    [action, theme]
  );

  if (!siteKey) {
    return (
      <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] text-stone-500">
        <ShieldCheck className="w-3.5 h-3.5 text-[#d82b7d] shrink-0" />
        <span>Cloudflare Turnstile koruması hazır (kurulum modu).</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center my-2 min-h-[65px]">
      <Turnstile
        id={id || `turnstile-${action}`}
        siteKey={siteKey}
        options={options}
        onSuccess={onVerify}
        onExpire={onExpire}
        onError={(err) => {
          console.warn("[Cloudflare Turnstile] Widget error:", err);
          // Drop any token from before the error so the form does not submit a dead one.
          onExpire?.();
        }}
      />
    </div>
  );
});
