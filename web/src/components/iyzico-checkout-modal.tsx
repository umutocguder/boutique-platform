/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useRef } from "react";
import { X, ShieldCheck, Lock } from "lucide-react";

interface IyzicoCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  checkoutFormContent?: string;
  paymentPageUrl?: string;
}

export default function IyzicoCheckoutModal({
  isOpen,
  onClose,
  checkoutFormContent,
  paymentPageUrl,
}: IyzicoCheckoutModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !checkoutFormContent || !containerRef.current) return;

    // Clear previous elements
    containerRef.current.innerHTML = "";

    // Create wrapper div
    const wrapper = document.createElement("div");
    wrapper.innerHTML = checkoutFormContent;

    // Execute any script tags included in checkoutFormContent
    const scripts = wrapper.querySelectorAll("script");
    const scriptElements: HTMLScriptElement[] = [];

    scripts.forEach((oldScript) => {
      const newScript = document.createElement("script");
      Array.from(oldScript.attributes).forEach((attr) => {
        newScript.setAttribute(attr.name, attr.value);
      });
      newScript.appendChild(document.createTextNode(oldScript.innerHTML));
      scriptElements.push(newScript);
      oldScript.parentNode?.removeChild(oldScript);
    });

    containerRef.current.appendChild(wrapper);

    // Append scripts so they execute in DOM context
    scriptElements.forEach((script) => {
      containerRef.current?.appendChild(script);
    });

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, [isOpen, checkoutFormContent]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-stone-900 text-sm">iyzico</span>
                <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded">256-BIT SSL</span>
              </div>
              <p className="text-[11px] text-stone-500">Güvenli 3D Secure Kart ile Ödeme</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Container */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-[420px] flex flex-col justify-center">
          <div ref={containerRef} id="iyzico-payment-container" className="w-full">
            {/* If script didn't render or if paymentPageUrl exists, offer direct button */}
            {paymentPageUrl && !checkoutFormContent && (
              <div className="text-center py-8 space-y-4">
                <p className="text-sm text-stone-600">Ödemenizi tamamlamak için iyzico güvenli ödeme sayfasına yönlendiriliyorsunuz:</p>
                <a
                  href={paymentPageUrl}
                  target="_self"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#d82b7d] text-white font-bold rounded-xl text-sm hover:bg-[#c2256b] shadow-md transition-all"
                >
                  <Lock className="w-4 h-4" />
                  <span>iyzico Güvenli Ödeme Sayfasına Git</span>
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-stone-200 bg-stone-50/80 flex items-center justify-between text-[11px] text-stone-500">
          <div className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Kart bilgileriniz Miss Betyy sunucularında asla saklanmaz.</span>
          </div>
          <span className="font-semibold text-stone-600">TCMB / BDDK Lisanslı</span>
        </div>
      </div>
    </div>
  );
}
