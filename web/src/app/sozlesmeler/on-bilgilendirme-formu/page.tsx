/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ön Bilgilendirme Formu | Miss Betyy Butik",
  description: "Miss Betyy Butik Ön Bilgilendirme Formu. Sipariş öncesi tüketici hakları, satıcı bilgileri ve teslimat koşulları.",
};

export default function OnBilgilendirmeFormuPage() {
  return (
    <LegalPageLayout
      title="Ön Bilgilendirme Formu"
      subtitle="Siparişinizi onaylamadan önce 6502 sayılı Kanun gereği sunulan yasal bilgilendirmedir."
    >
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">1. SATICI BİLGİLERİ</h2>
        <div className="bg-stone-50 p-4 rounded-xl space-y-2 text-xs sm:text-sm">
          <p><strong>Satıcı Unvanı / Mükellef Adı:</strong> Fatih Özkulu (Miss Betyy Butik)</p>
          <p><strong>Vergi Dairesi &amp; VKN:</strong> Selçuk Vergi Dairesi (Konya) / 7010302920</p>
          <p><strong>Resmi İş Yeri Adresi:</strong> Musalla Bağları Mah. Hayrakoşan Sk. No: 31 İç Kapı No: 1 Selçuklu / KONYA</p>
          <p><strong>Mağaza &amp; İade Adresi:</strong> Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA</p>
          <p><strong>Müşteri Hizmetleri Telefon:</strong> 0532 053 20 85</p>
          <p><strong>E-Posta:</strong> missbetyy42@gmail.com</p>
          <p><strong>Şikayet &amp; İade Bildirim Hattı:</strong> 0532 053 20 85 (WhatsApp &amp; Çağrı)</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">2. SÖZLEŞME KONUSU ÜRÜN VE HİZMET NİTELİKLERİ</h2>
        <p>
          Sipariş konusu ürünlerin temel özellikleri (türü, miktarı, rengi, bedeni, adedi) https://missbetyy.com adresinde ve sipariş özetinde yer almaktadır.
          Listelenen ve sitede ilan edilen fiyatlar satış fiyatıdır. İlan edilen fiyatlar ve vaatler güncelleme yapılana ve değiştirilene kadar geçerlidir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">3. TOPLAM FİYAT VE KARGO BİLGİSİ</h2>
        <p>
          Ürünlerin tüm vergiler (KDV) dahil toplam fiyatı, varsa teslimat masrafları sipariş özetinde gösterilir.
          Mağazada ilan edilen ücretsiz kargo limitinin üzerindeki siparişlerde kargo ücreti SATICI tarafından karşılanır; altındaki siparişlerde sepette gösterilen güncel kargo bedeli (varsayılan 125 TL) sipariş toplamına eklenir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">4. ÖDEME VE GÜVENLİK ALTYAPISI</h2>
        <p>
          Ödemeler, BDDK ve TCMB lisanslı <strong>PayTR Sanal POS</strong> (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.) güvencesiyle 256-bit SSL şifrelemeli 3D Secure onay ekranı üzerinden gerçekleştirilir.
          Kredi kartı / banka kartı numaranız, son kullanma tarihi ve CVV güvenlik kodunuz sistemlerimizde <strong>kesinlikle saklanmaz</strong>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">5. TESLİMAT SÜRESİ VE ŞEKLİ</h2>
        <p>
          Siparişleriniz, ödemenin onaylanmasını takip eden 1-3 iş günü içerisinde kargoya teslim edilir. Kargo takip numarası sipariş verirken bildirdiğiniz
          e-posta ve telefon numarasına SMS / bildirim olarak iletilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">6. CAYMA HAKKI VE İADE USULÜ</h2>
        <p>
          Tüketici, mal tesliminden itibaren <strong>14 gün içinde</strong> hiçbir gerekçe göstermeksizin ve cezai şart ödemeksizin sözleşmeden cayma hakkına sahiptir.
          Cayma hakkı bildirimi SATICI&apos;ya e-posta veya WhatsApp üzerinden iletilmelidir. İade edilen ürünler orijinal ambalajında, denenmiş ancak yıpranmamış ve etiketli olmalıdır.
        </p>
        <p>
          İade onaylandığında, ürün bedeli 14 gün içinde ödemenin yapıldığı kart hesabına PayTR üzerinden aynen iade edilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">7. TÜKETİCİ ŞİKAYETLERİ VE ÇÖZÜM MERCİİ</h2>
        <p>
          Tüketici, şikayet ve itirazları konusunda başvurularını Ticaret Bakanlığı tarafından her yıl belirlenen parasal sınırlar dahilinde
          tüketicinin yerleşim yerinin bulunduğu veya tüketici işleminin yapıldığı yerdeki Tüketici Hakem Heyetine veya Tüketici Mahkemesine yapabilir.
        </p>
      </section>
    </LegalPageLayout>
  );
}
