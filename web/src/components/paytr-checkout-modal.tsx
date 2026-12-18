/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, Lock, X, Loader2, ExternalLink } from "lucide-react";

interface PaytrCheckoutModalProps {
  token: string;
  iframeUrl?: string;
  totalAmount: number;
  orderNumber: string;
  onCancel: () => void;
}

declare global {
  interface Window {
    iFrameResize?: (options: Record<string, unknown>, selector: string) => void;
  }
}

export function PaytrCheckoutModal({
  token,
  iframeUrl,
  totalAmount,
  orderNumber,
  onCancel,
}: PaytrCheckoutModalProps) {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const resizerBoundRef = useRef(false);
  const srcUrl = iframeUrl || `https://www.paytr.com/odeme/guvenli/${token}`;

  const bindResizerOnce = () => {
    if (resizerBoundRef.current) return;
    if (typeof window !== "undefined" && typeof window.iFrameResize === "function") {
      try {
        window.iFrameResize({ checkOrigin: false }, "#paytriframe");
        resizerBoundRef.current = true;
      } catch {}
    }
  };

  useEffect(() => {
    resizerBoundRef.current = false;
    setIframeLoaded(false);

    const scriptId = "paytr-iframe-resizer-script-v2";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://www.paytr.com/js/iframeResizer.min.js?v2";
      script.async = true;
      script.addEventListener("load", bindResizerOnce);
      document.body.appendChild(script);
    } else {
      bindResizerOnce();
    }
  }, [token]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Top Security Bar */}
        <div className="bg-[#1A1A1A] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <span className="text-xs font-bold uppercase tracking-widest block">
                PayTR 3D Secure Güvenli Ödeme Ortamı
              </span>
              <span className="text-[10px] text-stone-400">
                Sipariş No: {orderNumber} • Tutar: ₺{totalAmount.toLocaleString("tr-TR")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
              <Lock className="w-3 h-3" /> 256-Bit SSL / 3D Secure
            </span>
            <button
              type="button"
              onClick={onCancel}
              className="text-stone-400 hover:text-white p-1 rounded-lg transition-colors"
              aria-label="Ödeme penceresini kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Official PayTR Hosted iFrame Container */}
        <div className="p-3 sm:p-5 max-h-[84vh] overflow-y-auto bg-stone-50/40 relative min-h-[560px]">
          {!iframeLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/90 z-10">
              <Loader2 className="w-8 h-8 text-stone-700 animate-spin" />
              <p className="text-xs font-medium text-stone-600">
                PayTR güvenli ödeme ekranı yükleniyor...
              </p>
            </div>
          )}
          <iframe
            src={srcUrl}
            id="paytriframe"
            allow="payment *"
            frameBorder={0}
            scrolling="auto"
            style={{ width: "100%", minHeight: "600px", height: "620px" }}
            onLoad={() => {
              setIframeLoaded(true);
              bindResizerOnce();
            }}
            title="PayTR Güvenli Ödeme Formu"
          />
        </div>

        {/* Bottom Trust Strip */}
        <div className="px-6 py-3 bg-stone-100 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <span>
            Kart bilgileriniz <strong>Miss Betyy</strong> sunucularında tutulmaz; doğrudan{" "}
            <strong>PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.</strong> güvenli iFrame altyapısında işlenir.
          </span>
          <a
            href={srcUrl}
            target="_top"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#d82b7d] hover:underline"
          >
            <span>3D ekranı görünmezse tam sayfada aç</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
