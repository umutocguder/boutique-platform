/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, MessageCircle, ArrowLeft, ShieldCheck } from "lucide-react";

export default function CheckoutRedirectPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-stone-200 shadow-xl text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 mx-auto flex items-center justify-center">
          <ShieldCheck className="w-8 h-8" />
        </div>

        <div>
          <h1 className="text-2xl font-bold font-serif text-stone-900">Miss Betyy Butik</h1>
          <p className="text-xs text-stone-500 mt-1">
            Güvenli Ödeme & Sipariş Yönlendirmesi
          </p>
        </div>

        <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 p-4 rounded-2xl border border-stone-200/70">
          Sitemiz üzerinden doğrudan kart bilgisi toplanmamaktadır. Tüm kartlı ve taksitli alışverişleriniz <strong>Shopier Güvenli Ödeme</strong> altyapısıyla, beden ve özel siparişleriniz ise <strong>WhatsApp</strong> hattımız üzerinden alınmaktadır.
        </p>

        <div className="space-y-3 pt-2">
          <a
            href="https://www.shopier.com/misbetyy"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shopier Mağazamızdan Kartla Güvenle Al ↗</span>
          </a>

          <a
            href="https://wa.me/905320532085?text=Merhaba%20Miss%20Betyy%20Butik,%20siparis%20vermek%20istiyorum."
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Sipariş & Danışma Hattı</span>
          </a>

          <Link
            href="/"
            className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Koleksiyona Geri Dön</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
