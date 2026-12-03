/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock, X, Loader2 } from "lucide-react";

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
  const srcUrl = iframeUrl || `https://www.paytr.com/odeme/guvenli/${token}`;

  useEffect(() => {
    const scriptId = "paytr-iframe-resizer-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    const initResizer = () => {
      if (typeof window !== "undefined" && typeof window.iFrameResize === "function") {
        try {
          window.iFrameResize({}, "#paytriframe");
        } catch {}
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://www.paytr.com/js/iframeResizer.min.js";
      script.async = true;
      script.onload = initResizer;
      document.body.appendChild(script);
    } else {
      initResizer();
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
              <Lock className="w-3 h-3" /> 256-Bit SSL / PCI-DSS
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
        <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto bg-stone-50/40 relative min-h-[460px]">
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
            frameBorder={0}
            scrolling="auto"
            style={{ width: "100%", minHeight: "460px" }}
            onLoad={() => {
              setIframeLoaded(true);
              if (typeof window !== "undefined" && typeof window.iFrameResize === "function") {
                try {
                  window.iFrameResize({}, "#paytriframe");
                } catch {}
              }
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
          <span className="font-bold text-stone-700">TCMB &amp; BDDK Lisanslı Ödeme Kuruluşu</span>
        </div>
      </div>
    </div>
  );
}
