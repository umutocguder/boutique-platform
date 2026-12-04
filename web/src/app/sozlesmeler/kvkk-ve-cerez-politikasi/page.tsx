/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "KVKK ve Çerez Politikası | Miss Betyy Butik",
  description: "6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) Aydınlatma Metni ve Miss Betyy Butik Çerez Politikası.",
};

export default function KvkkVeCerezPolitikasiPage() {
  return (
    <LegalPageLayout
      title="KVKK Aydınlatma Metni ve Çerez Politikası"
      subtitle="6698 sayılı Kişisel Verilerin Korunması Kanunu uyarınca haklarınız ve veri işleme ilkelerimiz."
    >
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">1. VERİ SORUMLUSUNUN KİMLİĞİ</h2>
        <p>
          6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) uyarınca, <strong>Fatih Özkulu — Miss Betyy Butik</strong> (Vergi Dairesi: Selçuk / VKN: 7010302920, Resmi Adres: Musalla Bağları Mah. Hayrakoşan Sk. No: 31 İç Kapı No: 1 Selçuklu / KONYA, Mağaza: Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA)
          olarak, veri sorumlusu sıfatıyla kişisel verilerinizi mevzuata uygun şekilde işlemekte ve korumaktayız.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">2. İŞLENEN KİŞİSEL VERİLERİNİZ VE İŞLEME AMAÇLARI</h2>
        <p>Sitemiz üzerinden alışveriş yaparken veya iletişim kanallarımızı kullanırken aşağıdaki kişisel verileriniz işlenmektedir:</p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li><strong>Kimlik Bilgileri:</strong> Ad, soyad, T.C. kimlik numarası (fatura düzenleme zorunluluğu kapsamında).</li>
          <li><strong>İletişim Bilgileri:</strong> Telefon numarası, teslimat ve fatura adresi, e-posta adresi.</li>
          <li><strong>Müşteri İşlem Bilgileri:</strong> Sipariş geçmişi, sepet içeriği, kargo takip bilgileri, talep ve şikayet kayıtları.</li>
          <li><strong>İşlem Güvenliği Bilgileri:</strong> IP adresi, oturum çerezleri, sistem giriş-çıkış logları.</li>
        </ul>
        <p className="mt-2">
          Bu veriler; siparişlerin teslim edilmesi, mesafeli satış sözleşmesinin ifası, e-fatura/e-arşiv düzenlenmesi,
          PayTR üzerinden güvenli ödeme tahsilatı yapılması ve yasal yükümlülüklerin karşılanması amacıyla işlenmektedir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">3. KİŞİSEL VERİLERİN AKTARILMASI</h2>
        <p>
          Kişisel verileriniz, yalnızca siparişin yerine getirilmesi amacıyla sınırlı olmak üzere anlaşmalı kargo firmalarına,
          yasal faturalandırma için mali müşavir ve e-fatura entegratörlerine, ödemenin tahsili için <strong>PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.</strong>&apos;ye
          ve mevzuatın zorunlu kıldığı durumlarda yetkili kamu kurum ve kuruluşlarına aktarılmaktadır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">4. ÇEREZ (COOKIE) POLİTİKASI</h2>
        <p>
          https://missbetyy.com web sitesinde kullanıcı deneyimini iyileştirmek, sepet içeriğini oturum boyunca hatırlamak ve güvenliği sağlamak
          amacıyla çerezler (cookies) kullanılmaktadır:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li><strong>Zorunlu Çerezler:</strong> Alışveriş sepetinizin kaybolmaması, müşteri girişi ve CSRF güvenlik denetimleri için teknik olarak zorunlu çerezlerdir.</li>
          <li><strong>Performans ve Güvenlik Çerezleri:</strong> Sayfa yükleme hızını optimize etmek ve yetkisiz oturum girişimlerini engellemek için kullanılan anonim telemetri çerezleridir.</li>
        </ul>
        <p className="mt-2">
          Tarayıcınızın ayarlarından çerez kullanımını dilediğiniz zaman sınırlandırabilir veya tamamen kapatabilirsiniz; ancak zorunlu çerezlerin
          kapatılması halinde sepet ve ödeme işlevleri düzgün çalışmayabilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">5. KVKK KAPSAMINDAKİ HAKLARINIZ (MADDE 11)</h2>
        <p>
          KVKK&apos;nın 11. maddesi uyarınca Miss Betyy Butik&apos;e başvurarak: kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme,
          amacına uygun kullanılıp kullanılmadığını öğrenme, eksik veya yanlış işlenmişse düzeltilmesini isteme ve silinmesini talep etme haklarına sahipsiniz.
        </p>
        <p>
          Hesabınızı sildiğinizde hesap bilgileriniz ve sipariş kayıtlarınızdaki kişisel bilgileriniz hemen anonimleştirilir. Giriş ve güvenlik
          kayıtlarında kalan IP adresi gibi izler en fazla 90 gün saklanır, ardından silinir.
        </p>
        <p>
          Taleplerinizi <strong>missbetyy42@gmail.com</strong> adresine kimliğinizi teyit edici belgelerle birlikte iletebilirsiniz.
        </p>
      </section>
    </LegalPageLayout>
  );
}
