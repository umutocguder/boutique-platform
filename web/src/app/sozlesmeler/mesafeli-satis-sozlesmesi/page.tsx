/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mesafeli Satış Sözleşmesi | Miss Betyy Butik",
  description: "Miss Betyy Butik Mesafeli Satış Sözleşmesi. 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve PayTR uyumlu tüketici hakları.",
};

export default function MesafeliSatisSozlesmesiPage() {
  return (
    <LegalPageLayout
      title="Mesafeli Satış Sözleşmesi"
      subtitle="6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği gereğince hazırlanmıştır."
    >
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 1 – TARAFLAR</h2>
        <div className="bg-stone-50 p-4 rounded-xl space-y-2 text-xs sm:text-sm">
          <p className="font-semibold text-stone-800">1.1. SATICI BİLGİLERİ:</p>
          <p><strong>Unvan / Mükellef Adı:</strong> Fatih Özkulu (Miss Betyy Butik)</p>
          <p><strong>Vergi Dairesi &amp; VKN:</strong> Selçuk Vergi Dairesi (Konya) / 7010302920</p>
          <p><strong>Resmi İş Yeri Adresi:</strong> Musalla Bağları Mah. Hayrakoşan Sk. No: 31 İç Kapı No: 1 Selçuklu / KONYA</p>
          <p><strong>Mağaza &amp; İade Adresi:</strong> Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA</p>
          <p><strong>Telefon:</strong> 0532 053 20 85</p>
          <p><strong>E-Posta:</strong> missbetyy42@gmail.com</p>
          <p><strong>Web Sitesi:</strong> https://missbetyy.com</p>
        </div>
        <div className="bg-stone-50 p-4 rounded-xl space-y-2 text-xs sm:text-sm mt-3">
          <p className="font-semibold text-stone-800">1.2. ALICI (TÜKETİCİ) BİLGİLERİ:</p>
          <p>
            Alıcı, https://missbetyy.com internet sitesinden sipariş veren, sipariş formunda adı, soyadı, teslimat adresi,
            telefonu ve e-posta adresi belirtilen gerçek veya tüzel kişidir. Sipariş sırasında bildirilen bilgiler esas alınır.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 2 – SÖZLEŞMENİN KONUSU</h2>
        <p>
          İşbu Sözleşme&apos;nin konusu, ALICI&apos;nın SATICI&apos;ya ait https://missbetyy.com internet sitesinden elektronik ortamda siparişini yaptığı,
          aşağıda nitelikleri ve satış fiyatı belirtilen ürünün satışı ve teslimi ile ilgili olarak 6502 sayılı Tüketicinin Korunması Hakkında Kanun
          ve Mesafeli Sözleşmeler Yönetmeliği hükümleri gereğince tarafların hak ve yükümlülüklerinin saptanmasıdır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 3 – SÖZLEŞME KONUSU ÜRÜN, FİYAT VE ÖDEME</h2>
        <p>
          Ürünlerin cinsi, türü, miktarı, rengi, bedeni, satış bedeli, ödeme şekli ve teslimat bilgileri siparişin sonlandığı andaki sepet ve fatura
          bilgilerinde yer aldığı gibidir. Tüm fiyatlar Türk Lirası (₺) cinsinden olup, yasal tüm vergiler (KDV) dahildir.
        </p>
        <p>
          Ödemeler, BDDK / TCMB lisanslı <strong>PayTR Sanal POS</strong> (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.) altyapısı üzerinden 256-bit SSL şifrelemeli 3D Secure güvenli ödeme
          yoluyla kredi kartı veya banka kartı ile tahsil edilir. ALICI&apos;nın kart bilgileri SATICI sunucularında asla tutulmaz ve işlenmez.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 4 – TESLİMAT VE KARGO ESASLARI</h2>
        <p>
          Sipariş konusu ürün, yasal 30 günlük süreyi aşmamak koşulu ile her bir ürün için ALICI&apos;nın yerleşim yerinin uzaklığına bağlı olarak
          internet sitesinde belirtilen süre zarfında ALICI veya gösterdiği adresteki kişi/kuruluşa anlaşmalı kargo firması aracılığıyla teslim edilir.
        </p>
        <p>
          Mağazada ilan edilen ücretsiz kargo limitinin üzerindeki alışverişlerde kargo ücretsizdir; altındaki siparişlerde sepette gösterilen güncel kargo bedeli (varsayılan 125 TL) ALICI tarafından sipariş anında ödenir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 5 – CAYMA HAKKI (14 GÜN)</h2>
        <p>
          ALICI, hiçbir hukuki ve cezai sorumluluk üstlenmeksizin ve hiçbir gerekçe göstermeksizin, malın teslim alındığı tarihten itibaren
          <strong> 14 (on dört) gün</strong> içerisinde cayma hakkını kullanabilir.
        </p>
        <p>
          Cayma hakkının kullanılması için bu süre içinde SATICI&apos;ya e-posta (missbetyy42@gmail.com) veya WhatsApp destek hattı (0532 053 20 85)
          üzerinden yazılı bildirimde bulunulması ve ürünün kullanılmamış, etiketleri sökülmemiş, tekrar satılabilirlik özelliğini kaybetmemiş olması şarttır.
        </p>
        <p>
          Cayma hakkı bildirimi ulaştıktan sonra SATICI, 14 gün içinde tahsil edilen tüm bedeli PayTR Sanal POS üzerinden ALICI&apos;nın kartına kesintisiz olarak iade eder.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 6 – CAYMA HAKKI KULLANILAMAYACAK HALLER</h2>
        <p>
          Mevzuat gereği; ALICI&apos;nın özel istek ve talepleri uyarınca üretilen veya üzerinde tadilat/özelleştirme yapılan mallar, hijyen koşulları nedeniyle
          ambalajı açılmış iç giyim, küpe/aksesuar ve doğrudan tenle temas eden hijyenik ürünlerde cayma hakkı kullanılamaz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 7 – UYUŞMAZLIKLARIN ÇÖZÜMÜ</h2>
        <p>
          İşbu Sözleşme&apos;den doğabilecek uyuşmazlıklarda, Ticaret Bakanlığı&apos;nca her yıl belirlenen parasal sınırlar dahilinde ALICI&apos;nın malı satın aldığı veya
          ikametgahının bulunduğu yerdeki Tüketici Hakem Heyetleri ile Tüketici Mahkemeleri yetkilidir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">MADDE 8 – YÜRÜRLÜK</h2>
        <p>
          ALICI, internet sitesi üzerinden siparişi tamamladığında işbu Sözleşme&apos;nin tüm koşullarını kabul etmiş sayılır. SATICI, siparişin gerçekleşmesi
          öncesinde işbu sözleşmenin sitede ALICI tarafından okunup kabul edildiğine dair elektronik onayı almakla yükümlüdür.
        </p>
      </section>
    </LegalPageLayout>
  );
}
