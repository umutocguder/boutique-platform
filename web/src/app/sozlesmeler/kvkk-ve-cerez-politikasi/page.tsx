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
          veri sorumlusu sıfatıyla kişisel verilerinizi mevzuata uygun şekilde işlemekte ve korumaktayız.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">2. İŞLENEN KİŞİSEL VERİLER</h2>
        <p>missbetyy.com üzerinden alışveriş yaptığınızda, hesap oluşturduğunuzda veya bizimle iletişime geçtiğinizde aşağıdaki veriler işlenir:</p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li><strong>Kimlik Bilgileri:</strong> Ad, soyad ve isteğe bağlı olarak girdiğiniz T.C. kimlik numarası. T.C. kimlik numarası zorunlu değildir; bireysel alışverişte boş bırakabilirsiniz. Girilmesi halinde şifreli olarak saklanır ve yalnızca e-fatura ve yasal faturalandırma yükümlülükleri için kullanılır.</li>
          <li><strong>İletişim Bilgileri:</strong> E-posta adresi, telefon numarası, teslimat ve fatura adresi.</li>
          <li><strong>Hesap Bilgileri:</strong> E-posta adresi ve şifrenizin tuzlanmış (salted) özeti. Şifreniz düz metin olarak saklanmaz.</li>
          <li><strong>Müşteri İşlem Bilgileri:</strong> Sipariş kayıtları, sipariş tutarı, kargo takip bilgileri, iade ve destek talepleri.</li>
          <li><strong>Ödeme Bilgileri:</strong> Ödemenin sonucu (başarılı/başarısız, tutar, sipariş numarası). Kredi kartı numaranız, son kullanma tarihiniz ve CVV kodunuz sitemize hiçbir zaman ulaşmaz; doğrudan ödeme kuruluşu PayTR tarafından işlenir.</li>
          <li><strong>İşlem Güvenliği Bilgileri:</strong> IP adresi, giriş denemesi ve geçici kilit kayıtları, oturum kayıtları, yönetici işlemlerine ait denetim (audit) kayıtları, bot doğrulama (Cloudflare Turnstile) sonucu ve sistem giriş-çıkış kayıtları.</li>
          <li><strong>E-posta Kayıtları:</strong> Sipariş onayı, doğrulama kodu ve hesap bildirimi gibi sizinle paylaşılan e-postaların alıcı adresi ve içeriği.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">3. İŞLEME AMAÇLARI VE HUKUKİ SEBEPLER</h2>
        <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
          <li>
            <strong>Sipariş, ödeme, teslimat, iade ve müşteri hizmetleri;</strong> mesafeli satış sözleşmesinin kurulması ve ifası.
            Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması).
          </li>
          <li>
            <strong>Hesap oluşturma, tek kullanımlık doğrulama kodu ile giriş, hesap silme talebinin yerine getirilmesi.</strong>
            Hukuki sebep: KVKK m.5/2-c.
          </li>
          <li>
            <strong>E-fatura ve e-arşiv düzenlenmesi, muhasebe kayıtları, Vergi Usul Kanunu ve Türk Ticaret Kanunu kapsamındaki saklama ve bildirim yükümlülüklerinin yerine getirilmesi, yetkili kamu kurum ve kuruluşlarına bilgi verilmesi.</strong>
            Hukuki sebep: KVKK m.5/2-ç (hukuki yükümlülük).
          </li>
          <li>
            <strong>Siteyi ve hesapları kötüye kullanıma karşı korumak;</strong> brute-force saldırılarının engellenmesi, bot doğrulaması, güvenlik ve denetim kayıtlarının tutulması.
            Hukuki sebep: KVKK m.5/2-f (veri sorumlusunun meşru menfaati) ve gerektiğinde m.5/2-ç.
          </li>
        </ul>
        <p className="mt-2">
          Bu metinde yer alan işlemlerin hiçbiri için açık rızanıza dayanılmamaktadır. Açık rıza gerektiren bir işleme (örneğin pazarlama iletisi göndermek) başlanması halinde rızanız ayrıca ve ilgili işlemden önce alınacaktır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">4. KİŞİSEL VERİLERİN AKTARILMASI VE YURT DIŞI AKTARIM</h2>
        <p>Kişisel verileriniz, yukarıdaki amaçlarla sınırlı olarak aşağıdaki taraflara aktarılabilir:</p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li><strong>Bulut altyapı ve veri hizmetleri (Cloudflare):</strong> Web sitesinin barındırılması, veritabanı, dosya depolama ve bot doğrulama hizmetleri. Cloudflare, ABD merkezli bir şirkettir; veriler yurt dışındaki sunucularda işlenebilir.</li>
          <li><strong>E-posta gönderim hizmeti (Resend ve yedek gönderimde Google LLC / Gmail SMTP):</strong> Doğrulama kodu, sipariş ve hesap bildirimlerinin iletilmesi. Her iki hizmet sağlayıcı ABD merkezlidir; e-posta gönderim verileri yurt dışına aktarılabilir.</li>
          <li><strong>Ödeme kuruluşu (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.):</strong> Ödemenin tahsili. Kart bilgileriniz doğrudan PayTR ödeme ekranına girilir.</li>
          <li><strong>Anlaşmalı kargo firması:</strong> Siparişin teslimi için ad, soyad, telefon ve teslimat adresi.</li>
          <li><strong>Yetkili kamu kurum ve kuruluşları:</strong> Yalnızca mevzuatın zorunlu kıldığı hallerde talep üzerine.</li>
        </ul>
        <p className="mt-2">
          Yurt dışına yapılan aktarımlar KVKK m.9 hükümlerine uygun olarak, ilgili hizmet sağlayıcıların sunduğu veri koruma güvencelerine dayanılarak gerçekleştirilir.
          Kişisel verileriniz reklam amacıyla satılmaz veya üçüncü kişilere pazarlanmaz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">5. SAKLAMA SÜRELERİ</h2>
        <p>Kişisel verileriniz, işleme amacının gerektirdiği süre boyunca ve yasal saklama süreleri dikkate alınarak aşağıdaki sürelerle saklanır:</p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li><strong>Sipariş ve fatura kayıtları:</strong> Vergi Usul Kanunu ve Türk Ticaret Kanunu gereği 10 yıl. Hesabınızı silseniz de bu süre boyunca saklanır; süre dolduğunda alıcı bilgileri otomatik olarak anonimleştirilir.</li>
          <li><strong>Hesap bilgileri:</strong> Hesap açık olduğu sürece. Hesabınızı sildiğinizde hesap bilgileriniz hemen anonimleştirilir.</li>
          <li><strong>Doğrulama (OTP) kodları:</strong> 1 gün.</li>
          <li><strong>Doğrulanmamış hesaplar:</strong> Doğrulanmadığı durumda 1 gün içinde silinir.</li>
          <li><strong>Geçici giriş ve hız sınırlama (throttle) kayıtları:</strong> 1 gün.</li>
          <li><strong>E-posta gönderim kayıtları ve denetim (audit) kayıtları, IP adresi izleri dahil:</strong> 90 gün.</li>
          <li><strong>Gece yedekleri:</strong> 30 gün; yedekler AES-256-GCM ile şifrelenerek saklanır. Silinen veya anonimleştirilen bilgiler, en geç 30 gün içinde yedeklerden de kalkar.</li>
          <li><strong>Oturum çerezleri:</strong> En fazla 7 gün.</li>
        </ul>
        <p className="mt-2">
          Saklama süresi dolan veriler silinir, yok edilir veya anonimleştirilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">6. ÇEREZLER VE BENZERİ TEKNOLOJİLER</h2>
        <p>
          missbetyy.com yalnızca çalışması için zorunlu olan çerezleri kullanır. Reklam, pazarlama veya analiz amacıyla çerez kullanılmaz.
        </p>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li>
            <strong>Müşteri oturum çerezi (mb_customer_session):</strong> Hesabınıza giriş yaptığınızda oturumu sürdürmek için kullanılır.
            Yalnızca HTTP üzerinden erişilebilir (HttpOnly), yalnızca güvenli bağlantılarda gönderilir (Secure) ve üçüncü sitelerden gelen isteklerde gönderilmez (SameSite=Strict). En fazla 7 gün geçerlidir.
          </li>
          <li>
            <strong>Yönetici oturum çerezi (mb_admin_session):</strong> Yalnızca yönetici paneline giriş yapan yetkili kişiler için oluşturulur. Mağaza ziyaretçilerine ayarlanmaz.
          </li>
          <li>
            <strong>Tarayıcı yerel depolaması:</strong> Alışveriş sepetiniz (misbetyy_cart) ve ödeme sürecindeki geçici bilgiler tarayıcınızda tutulur. Bu veriler, siz sipariş vermedikçe sunucularımıza gönderilmez.
          </li>
          <li>
            <strong>Cloudflare Turnstile:</strong> Giriş, kayıt ve form işlemlerinde botları ayırt etmek için kullanılan bir doğrulama betiğidir. Bu doğrulama sırasında IP adresiniz ve tarayıcı bilgileriniz Cloudflare tarafından işlenir.
          </li>
        </ul>
        <p className="mt-2">
          Tarayıcınızın ayarlarından çerezleri silebilir veya engelleyebilirsiniz. Ancak oturum çerezlerini engellemeniz halinde hesabınıza giriş yapamaz ve hesap işlemlerini gerçekleştiremezsiniz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">7. KVKK KAPSAMINDAKİ HAKLARINIZ (MADDE 11)</h2>
        <p>
          KVKK&apos;nın 11. maddesi uyarınca Miss Betyy Butik&apos;e başvurarak; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme,
          işleme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme,
          KVKK m.7 kapsamında silinmesini veya yok edilmesini isteme, düzeltme, silme ve yok etme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme,
          işlenen verilerin münhasıran otomatik sistemler ile analiz edilmesi sonucunda aleyhinize bir sonuç doğmasına itiraz etme ve kanuna aykırı işleme nedeniyle zarara uğramanız halinde zararın giderilmesini talep etme haklarına sahipsiniz.
        </p>
        <p>
          <strong>Hesabınızı silmek için:</strong> Hesabım sayfasındaki &quot;Hesabımı Sil (KVKK Beni Unut)&quot; seçeneğini kullanabilirsiniz. Hesabınız silindiğinde hesap bilgileriniz hemen anonimleştirilir. Geçmiş siparişlerinize ait fatura ve teslimat bilgileri ise yasal yükümlülük (KVKK m.5/2-ç) ve olası uyuşmazlıklarda hakların korunması (m.5/2-e) amacıyla hesabınızdan ayrılarak yasal saklama süresi boyunca saklanır; bu kayıtlardan telefon numaranız ve sipariş notlarınız silinir.
        </p>
        <p>
          <strong>Diğer taleplerinizi</strong> <strong>missbetyy42@gmail.com</strong> adresine, kimliğinizi teyit edici belgelerle birlikte iletebilirsiniz.
          Talepler en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. İşlemin ayrıca bir maliyet gerektirmesi halinde, Kişisel Verileri Koruma Kurulu&apos;nun belirlediği tarifedeki ücret alınabilir.
        </p>
        <p>
          Başvurunuzun reddedilmesi, verdiğimiz cevabın yetersiz bulunması veya süresinde cevap verilmemesi halinde; cevabı öğrendiğiniz tarihten itibaren 30 gün ve her halde başvuru tarihinden itibaren 60 gün içinde Kişisel Verileri Koruma Kurulu&apos;na şikâyette bulunabilirsiniz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 border-b pb-1">8. METNİN GÜNCELLENMESİ</h2>
        <p>
          Bu Aydınlatma Metni gerektiğinde güncellenebilir. Güncel metin her zaman bu sayfada yayımlanır.
        </p>
        <p className="font-semibold">Son güncelleme: 7 Aralık 2026</p>
      </section>
    </LegalPageLayout>
  );
}
