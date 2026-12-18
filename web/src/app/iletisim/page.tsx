/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";
import { MapPin, Phone, Mail, Clock, MessageCircle, ExternalLink, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "İletişim ve Künye | Miss Betyy Butik",
  description: "Miss Betyy Butik iletişim bilgileri, fiziki mağaza adresi, telefon numarası, Google Maps konumu ve ticari künye.",
};

export default function IletisimPage() {
  return (
    <LegalPageLayout
      title="İletişim ve Ticari Künye"
      subtitle="Sorularınız, sipariş takibi ve iade/değişim talepleriniz için bize kolayca ulaşabilirsiniz."
    >
      <div className="grid sm:grid-cols-2 gap-6">
        {/* Contact Info */}
        <div className="space-y-4">
          <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-3">
            <h2 className="text-sm font-bold text-stone-900 border-b pb-2 flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#d82b7d]" />
              <span>Müşteri Hizmetleri & WhatsApp</span>
            </h2>
            <p className="text-xs text-stone-600">Sipariş, beden danışmanlığı ve kargo bilgisi için:</p>
            <p className="text-sm font-bold text-stone-900">0532 053 20 85</p>
            <a
              href="https://wa.me/905320532085"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp ile Anında Yazın</span>
            </a>
          </div>

          <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-3">
            <h2 className="text-sm font-bold text-stone-900 border-b pb-2 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#d82b7d]" />
              <span>E-Posta Adresi</span>
            </h2>
            <p className="text-xs text-stone-600">Resmi yazışmalar, fatura ve yasal bildirimler için:</p>
            <p className="text-sm font-bold text-stone-900">missbetyy42@gmail.com</p>
          </div>

          <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-3">
            <h2 className="text-sm font-bold text-stone-900 border-b pb-2 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#d82b7d]" />
              <span>Çalışma Saatleri</span>
            </h2>
            <div className="text-xs text-stone-600 space-y-1">
              <p><strong>Pazartesi - Cumartesi:</strong> 09:30 - 20:00</p>
              <p><strong>Pazar:</strong> 11:00 - 18:30</p>
              <p className="text-emerald-700 font-semibold pt-1">Web Sitesi ve Sanal POS: 7/24 Kesintisiz Aktif</p>
            </div>
          </div>
        </div>

        {/* Store Location & Official Merchant Identity */}
        <div className="space-y-4">
          <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-3">
            <h2 className="text-sm font-bold text-stone-900 border-b pb-2 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#d82b7d]" />
              <span>Fiziki Mağaza Adresi</span>
            </h2>
            <p className="text-xs text-stone-700 leading-relaxed">
              <strong>Miss Betyy Butik</strong><br />
              Sarıyakup Mahallesi, Karaman Caddesi No: 42<br />
              Karatay / KONYA
            </p>
            <a
              href="https://maps.google.com/?q=Miss+Betyy+Butik+Konya"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#d82b7d] hover:underline"
            >
              <span>Google Haritalarda Aç</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="bg-pink-50/50 p-5 rounded-2xl border border-pink-200/60 space-y-3">
            <h2 className="text-sm font-bold text-[#701238] border-b border-pink-200 pb-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#d82b7d]" />
              <span>Ticari Künye & Yasal Bilgiler</span>
            </h2>
            <div className="text-xs text-stone-700 space-y-1.5">
              <p><strong>Resmi Unvan / Mükellef:</strong> Fatih Özkulu (Miss Betyy Butik)</p>
              <p><strong>Vergi Dairesi:</strong> Selçuk Vergi Dairesi (Konya)</p>
              <p><strong>Vergi Kimlik No (VKN):</strong> 7010302920</p>
              <p><strong>Resmi Vergi Levhası Adresi:</strong> Musalla Bağları Mah. Hayrakoşan Sk. No: 31 İç Kapı No: 1 Selçuklu / KONYA</p>
              <p><strong>Mağaza / İletişim Adresi:</strong> Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA</p>
              <p><strong>Faaliyet Alanı:</strong> 464102 - Tuhafiye ve Giyim Ürünleri Ticareti</p>
              <p><strong>Ödeme Altyapısı:</strong> PayTR Sanal POS (TCMB Lisanslı)</p>
              <p><strong>Güvenlik Standardı:</strong> 256-Bit SSL, 3D Secure; kart bilgileri PCI-DSS sertifikalı PayTR altyapısında işlenir</p>
            </div>
          </div>
        </div>
      </div>
    </LegalPageLayout>
  );
}
