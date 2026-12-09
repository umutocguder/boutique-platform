/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useState, useMemo, memo } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import { RefreshCw, ShieldCheck } from "lucide-react";

interface TurnstileWidgetProps {
  id?: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  onVerify: (token: string) => void;
  onExpire?: () => void;
}

function InternalCaptchaWidget({
  id,
  onVerify,
  onExpire,
}: Pick<TurnstileWidgetProps, "id" | "onVerify" | "onExpire">) {
  const [challenge, setChallenge] = useState<{ token: string; question: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const loadChallenge = async () => {
    setLoading(true);
    setAnswer("");
    onExpire?.();
    try {
      const res = await fetch("/api/auth/captcha", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; question?: string };
        if (data.token && data.question) {
          setChallenge({ token: data.token, question: data.question });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChallenge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnswerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9-]/g, "").slice(0, 5);
    setAnswer(val);
    if (challenge && /^-?\d+$/.test(val.trim())) {
      onVerify(`internal:${challenge.token}:${val.trim()}`);
    } else {
      onExpire?.();
    }
  };

  return (
    <div
      id={id}
      className="my-2 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2.5 text-xs text-stone-700"
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="flex items-center gap-1.5 font-semibold text-stone-800">
          <ShieldCheck className="w-3.5 h-3.5 text-[#d82b7d]" />
          <span>Güvenlik Doğrulaması</span>
        </span>
        <button
          type="button"
          onClick={() => void loadChallenge()}
          disabled={loading}
          className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-800 cursor-pointer"
          aria-label="Yeni güvenlik sorusu yükle"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          <span>Yenile</span>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 font-mono font-bold text-stone-900 select-none">
          {challenge ? `${challenge.question} = ?` : "Yükleniyor..."}
        </span>
        <input
          type="text"
          inputMode="numeric"
          value={answer}
          onChange={handleAnswerChange}
          placeholder="Sonuç"
          aria-label="Güvenlik sorusu sonucu"
          className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 focus:border-[#d82b7d] outline-none font-mono text-stone-900"
        />
      </div>
    </div>
  );
}

export const TurnstileWidget = memo(function TurnstileWidget({
  id,
  action = "login",
  theme = "light",
  onVerify,
  onExpire,
}: TurnstileWidgetProps) {
  const useInternalCaptcha = process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER === "internal";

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

  if (useInternalCaptcha) {
    return <InternalCaptchaWidget id={id || `internal-captcha-${action}`} onVerify={onVerify} onExpire={onExpire} />;
  }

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
