/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import React from "react";
import LegalPageLayout from "@/components/legal-page-layout";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gizlilik ve Güvenlik Politikası | Miss Betyy Butik",
  description: "Miss Betyy Butik şifreli bağlantı, PayTR güvenli ödeme altyapısı ve kişisel veri koruma önlemleri.",
};

export default function GizlilikVeGuvenlikPolitikasiPage() {
  return (
    <LegalPageLayout
      title="Gizlilik ve Güvenlik Politikası"
      subtitle="Sitemiz, en üst düzey şifreleme ve bankacılık güvenlik standartlarıyla korunmaktadır."
    >
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">1. GÜVENLİ ÖDEME VE KART BİLGİSİ GÜVENLİĞİ (PCI-DSS)</h2>
        <p>
          Miss Betyy Butik (https://missbetyy.com), müşterilerinin kredi kartı ve banka kartı güvenliğini en üst seviyede tutmayı ilke edinmiştir.
        </p>
        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs sm:text-sm text-emerald-950 space-y-2">
          <p className="font-bold">Sıfır Kart Saklama Prensibi (Zero Cardholder Data):</p>
          <p>
            Sitemiz üzerinden yapacağınız ödemelerde kredi kartı veya banka kartı numaranız, kart son kullanma tarihiniz ve CVV güvenlik kodunuz
            sunucularımızda <strong>asla saklanmaz, kaydedilmez ve sistem yöneticileri dahil hiç kimse tarafından görülemez</strong>.
          </p>
          <p>
            Tüm kart işlemleri, <strong>PayTR Sanal POS</strong> (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.) altyapısı üzerinden
            256-bit SSL şifrelemeli tüneller aracılığıyla doğrudan ilgili bankanın güvenli 3D Secure onay ekranına iletilir.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">2. 256-BİT SSL VERİ ŞİFRELEMESİ VE GÜVENLİK PROTOKOLLERİ</h2>
        <p>
          Sitemizin tamamında ve ödeme adımlarında uluslararası standartlarda <strong>256-bit SSL (Secure Sockets Layer)</strong> güvenlik sertifikası kullanılmaktadır.
          Girdiğiniz tüm kişisel veriler (ad, soyad, adres, telefon, e-posta) şifrelenerek iletilir ve üçüncü şahısların erişimine karşı tam koruma altındadır.
        </p>
        <p>
          Adres çubuğundaki kilit simgesi ve <code>https://</code> ibaresi, verilerinizin doğrudan şifreli bağlantı ile korunduğunu teyit eder.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">3. KULLANICI BİLGİLERİNİN KORUNMASI</h2>
        <p>
          Sipariş oluştururken veya hesap açarken paylaştığınız kişisel verileriniz, yalnızca siparişlerinizin teslimatı, faturalandırılması ve yasal
          gerekliliklerin yerine getirilmesi amacıyla kullanılır. Bilgileriniz ticari amaçla satılmaz. Hizmetin yerine getirilmesi için gerekli olduğu ölçüde
          ödeme, kargo, e-posta ve barındırma hizmet sağlayıcılarıyla ve yasal zorunluluk halinde yetkili kamu kurumlarıyla paylaşılır. Ayrıntılar
          KVKK Aydınlatma Metni&apos;nde yer almaktadır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">4. HESAP GÜVENLİĞİ VE BRUTE-FORCE KORUMASI</h2>
        <p>
          Şifreler PBKDF2 ile tuzlanarak saklanır; yönetici oturum belirteçleri HMAC-SHA256 ile imzalanır.
          Bir hesapta arka arkaya 5 hatalı şifre denemesinden sonra hesap geçici olarak kilitlenir; kilit süresi her ek hatada artar ve 15 dakikayı geçmez.
          IP adresi bazında da deneme sınırı uygulanarak brute-force saldırılarına karşı korunma sağlanır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">5. BİZE ULAŞIN</h2>
        <p>
          Güvenlik politikamız veya kişisel verilerinizin korunmasıyla ilgili her türlü soru, görüş ve talebiniz için
          <strong> missbetyy42@gmail.com</strong> adresine e-posta gönderebilir veya <strong>0532 053 20 85</strong> numaralı müşteri hizmetlerimizle iletişime geçebilirsiniz.
        </p>
      </section>
    </LegalPageLayout>
  );
}
