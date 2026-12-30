/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles, MapPin, Phone, Instagram, ShieldCheck, HeartHandshake } from "lucide-react";

export const metadata: Metadata = {
  title: "Hakkımızda | Miss Betyy Butik",
  description: "Konya Karatay'ın öncü kadın giyim ve yaşam tarzı markası Miss Betyy Butik hakkında bilgiler, mağaza konumu ve vizyonumuz.",
};

export default function HakkimizdaPage() {
  return (
    <LegalPageLayout
      title="Hakkımızda"
      subtitle="Zarafet, kalite ve modern kadın modasını Konya'dan tüm Türkiye'ye ulaştırıyoruz."
    >
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-[#d82b7d] font-bold text-sm">
          <Sparkles className="w-4 h-4" />
          <span>Hikayemiz & Marka Kimliğimiz</span>
        </div>
        <p>
          <strong>Miss Betyy Butik</strong>, Konya Karatay Sarıyakup&apos;ta başladığı moda yolculuğunda modern kadının şıklığını,
          zarafetini ve özgün tarzını yansıtan koleksiyonlarıyla öne çıkmaktadır. Özenle seçilmiş kumaşlar, kusursuz kalıplar ve
          güncel dünya trendlerini harmanlayarak hazırladığımız tasarımlarla butik giyimde güvenin adresi olmayı sürdürüyoruz.
        </p>
        <p>
          Mağazamızda özel tasarım abiyeler, günlük ve özel gün ikili/üçlü takımları, ipek kupra gömlekler, tunikler ve mevsimlik
          koleksiyonlar yer almaktadır. Her bir parçamız kumaş kalitesi, dikiş işçiliği ve renk uyumuyla titizlikle test edilerek
          askılardaki yerini alır.
        </p>
      </section>

      <section className="grid sm:grid-cols-2 gap-4 my-6">
        <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>%100 Orijinal Ürün & Kalite</span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Fotoğraflardaki ürünlerin tamamı kendi stüdyomuzda ve mağazamızda çekilmiş gerçek ürünlerdir.
            Gördüğünüz ürünün birebir aynısı özenle paketlenerek kapınıza ulaştırılır.
          </p>
        </div>

        <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
            <HeartHandshake className="w-4 h-4 text-[#d82b7d]" />
            <span>Koşulsuz Müşteri Memnuniyeti</span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Sipariş öncesinden teslimat sonrasına kadar WhatsApp destek hattımız üzerinden birebir beden danışmanlığı,
            kargo takibi ve kolay iade/değişim desteği sunuyoruz.
          </p>
        </div>
      </section>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-base font-bold text-stone-900">Fiziki Mağazamız & İletişim</h2>
        <p className="text-xs sm:text-sm text-stone-600">
          Konya&apos;daki fiziki mağazamızı ziyaret ederek koleksiyonlarımızı yakından deneyimleyebilir veya web sitemiz üzerinden
          güvenli Sanal POS ile 7/24 sipariş verebilirsiniz.
        </p>
        <div className="bg-pink-50/60 p-4 rounded-xl border border-pink-100 text-xs sm:text-sm space-y-2 text-stone-800">
          <p className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#d82b7d] shrink-0" />
            <span><strong>Adres:</strong> Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA</span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
            <span><strong>Telefon & WhatsApp:</strong> 0532 053 20 85</span>
          </p>
          <p className="flex items-center gap-2">
            <Instagram className="w-4 h-4 text-pink-600 shrink-0" />
            <span><strong>Instagram:</strong> @misbetyy</span>
          </p>
        </div>
      </section>
    </LegalPageLayout>
  );
}
