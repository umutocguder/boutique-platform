/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          cdata?: string;
          callback?: (token: string) => void;
          "error-callback"?: (error: unknown) => void;
          "expired-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          retry?: "auto" | "never";
          "refresh-expired"?: "auto" | "manual" | "never";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
      getResponse: (widgetId?: string) => string | undefined;
      ready: (callback: () => void) => void;
    };
  }
}

interface TurnstileWidgetProps {
  action?: string;
  onVerify: (token: string) => void;
  onExpire?: () => void;
}

export function TurnstileWidget({ action = "login", onVerify, onExpire }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  // Keep references fresh without triggering useEffect re-runs
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim();

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    let isMounted = true;
    let pollInterval: NodeJS.Timeout | null = null;

    const renderWidget = () => {
      if (!isMounted || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return; // Prevent duplicate instantiation

      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme: "light",
          size: "normal",
          callback: (token: string) => {
            if (isMounted) {
              onVerifyRef.current(token);
            }
          },
          "expired-callback": () => {
            if (isMounted && onExpireRef.current) {
              onExpireRef.current();
            }
          },
          "error-callback": (err: unknown) => {
            console.warn("[Cloudflare Turnstile] Widget error:", err);
          },
        });
      } catch (err) {
        console.warn("[Cloudflare Turnstile] render failed:", err);
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let attempts = 0;
      pollInterval = setInterval(() => {
        attempts += 1;
        if (window.turnstile) {
          if (pollInterval) clearInterval(pollInterval);
          renderWidget();
        } else if (attempts > 30) {
          if (pollInterval) clearInterval(pollInterval);
          console.warn("[Cloudflare Turnstile] Script timed out waiting to initialize.");
        }
      }, 100);
    }

    return () => {
      isMounted = false;
      if (pollInterval) clearInterval(pollInterval);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, action]); // Only re-run when siteKey or action explicitly changes!

  if (!siteKey) {
    return (
      <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] text-stone-500">
        <ShieldCheck className="w-3.5 h-3.5 text-[#d82b7d] shrink-0" />
        <span>Cloudflare Turnstile koruması hazır (kurulum modu).</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center my-2">
      <div
        id={`cf-turnstile-${action}`}
        ref={containerRef}
        className="min-h-[65px] flex items-center justify-center"
      />
    </div>
  );
}
