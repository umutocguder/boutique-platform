/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "İptal ve İade Koşulları | Miss Betyy Butik",
  description: "Miss Betyy Butik sipariş iptali, ürün iadesi, değişim prosedürü ve iyzico geri ödeme süreçleri.",
};

export default function IadeVeIptalKosullariPage() {
  return (
    <LegalPageLayout
      title="İptal, İade ve Değişim Koşulları"
      subtitle="Miss Betyy Butik üzerinden yapacağınız alışverişlerde müşteri memnuniyeti ve yasal haklarınız esastır."
    >
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">1. SİPARİŞ İPTALİ</h2>
        <p>
          Vermiş olduğunuz siparişi, kargoya teslim edilmeden önce aynı gün içerisinde ücretsiz olarak iptal edebilirsiniz.
          İptal talebinizi sipariş numaranızla birlikte WhatsApp destek hattımızdan (<strong>0532 053 20 85</strong>) veya e-posta ile
          (<strong>missbetyy42@gmail.com</strong>) iletmeniz yeterlidir.
        </p>
        <p>
          Kargoya verilmiş olan siparişler için iptal işlemi yapılamamakta olup, teslimat sonrasında yasal iade süreci işletilmektedir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">2. 14 GÜNLÜK YASAL İADE HAKKI</h2>
        <p>
          6502 sayılı Tüketicinin Korunması Hakkında Kanun uyarınca, teslim aldığınız ürünü teslim tarihinden itibaren
          <strong> 14 (on dört) gün</strong> içerisinde herhangi bir gerekçe göstermeksizin iade edebilirsiniz.
        </p>
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs sm:text-sm text-amber-900">
          <p className="font-semibold">İade Edilecek Üründe Aranan Şartlar:</p>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li>Ürünün orijinal barkodu, etiketi ve ambalajı zarar görmemiş olmalıdır.</li>
            <li>Ürün denenirken parfüm, deodorant veya makyaj lekesi bulaşmamış, yıkanmamış ve tadilat görmemiş olmalıdır.</li>
            <li>Varsa ürünle birlikte gönderilen kemer, broş, astar gibi tüm aksesuarları eksiksiz gönderilmelidir.</li>
          </ul>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">3. İADE SÜRECİ VE KARGO GÖNDERİMİ</h2>
        <p>
          İade etmek istediğiniz ürün için WhatsApp destek hattımızdan (0532 053 20 85) iade anlaşma kodunuzu alınız.
          Anlaşmalı kargo firmamız ile tarafımıza ulaştırılan ürünler, kalite kontrol ekibimiz tarafından incelenir.
        </p>
        <p>
          İade kabul şartlarına uygun bulunan ürünlerin onay bildirimi tarafınıza SMS / e-posta ile yapılır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">4. İADE ÜCRETİNİN HESABA YANSIMASI (İYZİCO GERİ ÖDEME)</h2>
        <p>
          İadesi onaylanan siparişlerin tutarı, ödemenin yapıldığı kredi kartına veya banka kartına <strong>iyzico Sanal POS altyapısı</strong> üzerinden derhal iade edilir.
        </p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li>Kredi kartı ile yapılan ödemelerde tutar, bankanızın süreçlerine bağlı olarak 1-3 iş günü içinde kart ekstrenize yansır.</li>
          <li>Banka (debit) kartı ile yapılan ödemelerde iade tutarının hesaba geçmesi 3-7 iş gününü bulabilmektedir.</li>
          <li>Taksitli yapılan alışverişlerin iadeleri bankaların kuralı gereğince karta taksitli olarak yansıtılmaktadır.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">5. DEĞİŞİM PROSEDÜRÜ</h2>
        <p>
          Beden veya renk değişimi taleplerinizde, ürün tarafımıza ulaştıktan sonra stok durumuna göre aynı ürünün farklı bedeni/rengi
          veya eşdeğer bir ürün tarafınıza sevk edilir. Değişim için WhatsApp destek hattımızla iletişime geçebilirsiniz.
        </p>
      </section>
    </LegalPageLayout>
  );
}
