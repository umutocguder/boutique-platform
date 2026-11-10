/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Phone, Mail, MapPin } from "lucide-react";

interface LegalPageLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export default function LegalPageLayout({ title, subtitle, children }: LegalPageLayoutProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 flex flex-col font-sans">
      {/* Top Notification Bar */}
      <div className="bg-[#701238] text-white text-xs py-2 px-4 text-center font-medium">
        Miss Betyy Butik • Resmi Bilgilendirme ve Hukuki Sözleşmeler
      </div>

      {/* Navigation Header */}
      <header className="bg-white border-b border-stone-200/80 sticky top-0 z-30 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-stone-700 hover:text-[#d82b7d] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Sayfaya Dön</span>
          </Link>

          <Link href="/" className="flex items-center gap-1.5 text-xl font-black tracking-tight text-stone-900">
            <span className="text-[#d82b7d]">miss betyy</span>
            <span className="text-[10px] bg-pink-100 text-[#d82b7d] font-bold px-1.5 py-0.5 rounded">BUTİK</span>
          </Link>

          <Link
            href="/checkout"
            className="text-xs font-bold text-[#d82b7d] hover:underline"
          >
            Sepetim / Ödeme
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-stone-200/80 shadow-xs">
          <div className="border-b border-stone-200/80 pb-6 mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-50 text-[#d82b7d] text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>PayTR &amp; E-Ticaret Mevzuatı Uyumlu</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-stone-500 mt-2 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          <div className="prose prose-stone max-w-none text-sm text-stone-700 leading-relaxed space-y-6">
            {children}
          </div>
        </div>
      </main>

      {/* Footer Summary */}
      <footer className="bg-white border-t border-stone-200/80 py-8 text-xs text-stone-500 mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="font-semibold text-stone-700">Fatih Özkulu — Miss Betyy Butik (Selçuk VD / VKN: 7010302920)</p>
            <p className="text-stone-500">Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA • Tel: 0532 053 20 85</p>
          </div>
          <p>© {new Date().getFullYear()} Miss Betyy Butik. Tüm hakları saklıdır.</p>
        </div>
      </footer>
    </div>
  );
}
