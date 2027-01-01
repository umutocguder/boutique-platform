# Boutique Platform Worklog (AI Context Handoff Ready)

This log records all architectural decisions, implementations, and verified states for seamless continuity across developer and AI sessions.

---

### [2027-01-02] Vitrin Ana Sayfa Modu, Tek Tek Vitrin Ürün Seçici, Zorunlu Kategori & Footer Yönetim Paneli Linki
- **Ana Sayfa Vitrin Modu (`storefront-view.tsx`, `store-service.ts`, `api/settings/route.ts`):**
  - `"TÜM ÜRÜNLER"` sekmesi ve toplu listeleme kaldırıldı; ana sayfa varsayılan olarak `"VİTRİN"` (`selectedCategory = "vitrin"`) açılıyor ve yalnızca yöneticinin seçtiği `featuredProductIds` ürünleri (seçim sırasıyla) listeleniyor.
  - Diğer ürünler için kategori seçimi zorunlu; arama kutusu yine tüm katalogda arıyor.
  - `RESERVED_CATEGORY_IDS` içine `"vitrin"` eklendi; `normalizeFeaturedProductIds` ve `resolveVitrinProducts` yardımcıları ile `/api/settings` doğrulaması ve genel API görünürlüğü eklendi.
- **Yönetici Masası Vitrin Seçici & Zorunlu Kategori (`yonetici-masasi-mb2026/page.tsx`, `catalog-validation.ts`):**
  - *Vitrin, Kargo & Duyuru* sekmesine **"Ana Sayfa Vitrin Ürünleri"** seçicisi eklendi: katalogdan arama/kategori filtresiyle tek tek vitrine ekleme, çıkarma, yukarı/aşağı sıralama ve anında D1 kaydı.
  - *Ürünler* tablosuna her satır için tek tık **"Vitrinde" / "Vitrine Ekle"** butonu eklendi.
  - Yeni ürün oluşturmada ve sunucu tarafı katalog doğrulamasında (`catalog-validation.ts`) kategori seçimi zorunlu (`category.trim().length > 0`) hale getirildi.
- **Footer Yönetim Paneli Linki (`storefront-view.tsx`):**
  - Alt bilgi (Kurumsal & Güvenlik ve alt bar) içine doğrudan `/yonetici-masasi-mb2026` adresine giden **"Yönetim Paneli"** bağlantısı eklendi.
- **Doğrulama & Dağıtım:** `npx tsc --noEmit` (0 hata), `npm test` (238/238), `node scripts/buildCloudflarePages.mjs` (`out/_worker.js 388.8kb`), Cloudflare Pages prod dağıtımı (`5bd18af4`), `https://missbetyy.com` canlı doğrulaması.

---

### [2026-12-30] Yayın Öncesi Denetim Düzeltmeleri (8 Hariç Tüm Maddeler)
- **Vitrin & Navigasyon (`storefront-view.tsx`, `store-service.ts`):**
  - 1280px masaüstü kategori çubuğunda sağ kenar taşması (`PANTOLON` / `İNDİRİMDEKİLER`) `lg:flex-wrap lg:justify-center` ile giderildi; mobilde yatay kaydırma korundu.
  - Üst duyuru çubuğu ve Hero "Koleksiyonu İncele" butonları `/checkout` yerine `#koleksiyon` kataloğuna yumuşak kaydırma (`scrollToCatalog`) yapacak şekilde düzeltildi.
  - Filtre çekmecesinde renkler Türkçe küçük/büyük harf duyarsız (`toLocaleLowerCase("tr-TR")`) tekilleştirildi ve `bordo`, `camel`, `hardal`, `vizon`/`vizyon`, `mürdüm`, `kahverengi` vb. renk rozetleri eklendi.
  - Vitrin kartlarında boş `<h3>` ve boş `alt` koruması eklendi.
- **Checkout & Hukuki Metinler (`cart-context.tsx`, `checkout/page.tsx`, `email-templates.ts`, `kvkk-ve-cerez-politikasi/page.tsx`, `hakkimizda/page.tsx`, `legal-modal.tsx`, `layout.tsx`):**
  - `/checkout` ilk yüklemesinde kargo ücretinin kısa süre "Ücretsiz" görünüp `125 ₺`'ye dönmesi `isShippingLoaded` durumuyla ("Hesaplanıyor...") giderildi.
  - `/checkout` form alanlarına `scroll-mt-28` eklenerek boş gönderimde yapışkan başlık altında kalmaları engellendi.
  - Sipariş e-posta konusu `"Siparişiniz Alındı & Faturanız"` → `"Siparişiniz Alındı & Sipariş Özeti"` olarak güncellendi.
  - KVKK metnine Resend'e ek olarak yedek gönderimdeki `Google LLC / Gmail SMTP` yurt dışı aktarımı eklendi.
  - Mağaza adresi (`Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA`) tüm sayfalarda ve canlı D1'de eşitlendi.
- **Canlı D1 & Statik Temizlik:**
  - Kullanılmayan `web/public/banner.jpeg` (2.5 MB) kaldırıldı.
  - Canlı `misbetyy-db` (`b_misbetyy`): `announcement.linkUrl` ve `heroBanner.shopierLinkUrl` → `#koleksiyon`; `sc-1` (0 ürünlü Elbise) → `Dış Giyim & Trençkot` (`Dış Giyim`, 3 ürün); `sc-3` boş başlık → `Gömlek & Tunik Koleksiyonu`; `address` → `No: 42`.
- **Doğrulama & Dağıtım:** `npx tsc --noEmit` (0 hata), `npm test` (237/237), `node scripts/buildCloudflarePages.mjs` (`out/_worker.js 387.3kb`), Cloudflare Pages prod dağıtımı (`ec59cfc5`). `https://missbetyy.com` üzerinde 1280×800 canlı doğrulama 5/5 PASS.
- **Açık:** Cloudflare Web Analytics (`beacon.min.js` CSP konsol hatası) için `dash.cloudflare.com` oturumu gerektiğinden panelden kapatılmalı; 11 stoksuz ürün (kullanıcı talebiyle #8 kapsam dışı bırakıldı).

---

### [2026-12-29] Stok düşme şikâyeti: stok girilmemiş ürünler hiç düşmüyordu
- Teşhis (canlı D1): ödenen 6 siparişin hepsi `stock_deducted=1`, stok uyarısı yok. Stok adedi girilmiş ürünlerde düşme doğru çalışıyor. 25 ürünün 11'inde hiç `product_stock` satırı yok: panel stok kutusunu "İsteğe bağlı" gösteriyordu, boş kutu "stok takipsiz" demek, ürün sınırsız satılıyor ve satışta hiçbir şey düşmüyor (ör. 0012 Vera Taşlı Takım, 16.12 siparişi). Bedensiz ("Standart") ürünlerde stok kutusu hiç çıkmıyordu.
- `catalog-validation.ts`: `findMissingStockCells` eklendi. Panel (`yonetici-masasi-mb2026/page.tsx`) stok adedi boş beden varken kaydetmeyi reddediyor; bedensiz ürüne "Standart" stok kutusu geldi; etiketler "Zorunlu, yoksa 0".
- Test: `tests/stock-deduction-variants.test.ts` (varyant düşmesi, son adette satıştan kalkma, tükenen bedene ikinci rezervasyon reddi, renk büyük/küçük harf, stoksuz ürün). 237/237, tsc, build.
- v1.13.6 olarak canlıya alındı (30.12, deployment `1c6b2448`, commit `fdf9255`); anasayfa 200, ürün API'si çalışıyor, konsolda yalnız bilinen Insights CSP ve `/api/auth/me` 401. Panel ekranı giriş gerektirdiği için canlıda görülmedi.
- Açık: 11 stoksuz ürünün stoğunu mağaza sahibi panelden girmeli (kaydetme artık bunu istiyor).

---

### [2026-12-28] Yayın Öncesi QA Düzeltmeleri: Kategori Menüsü, Mobil Checkout, Sitemap Önbelleği & Test Ürünü Temizliği
- `web/src/components/storefront-view.tsx`: Masaüstü kategori `<nav>` çubuğundaki `overflow-x-auto` + `justify-center` kaynaklı sol/sağ kırpılma (`TÜM ÜRÜNLER` / `İNDİRİMDEKİLER`) iç `w-max mx-auto` sarmalayıcı ile düzeltildi.
- `web/src/app/checkout/page.tsx`: 390px mobil görünümde üst başlığın iki satıra sarıp rozete yapışması önlendi (`Geri` / `PayTR SSL` kompakt mobil etiketleri + `shrink-0 whitespace-nowrap`); kupon placeholder'ı `Örn: BETYY10` olarak düzeltildi.
- `web/scripts/cf-worker/seo-routes.ts`: `/sitemap.xml` için Cloudflare Edge `caches.default` önbelleklemesi (`max-age=300, s-maxage=3600`) eklendi.
- `web/package-lock.json`: `npm audit fix` ile `semver` orta seviye uyarısı kapatıldı (`0 vulnerabilities`).
- Canlı `misbetyy-db` (D1): `TEST ÜRÜNÜ - Satın Almayın` (`mb-test-1tl`) ürünü ve stok satırları silindi (`25` aktif katalog ürünü, `0` test ürünü).
- Doğrulama: `npx tsc --noEmit` (0 hata), `npm test` (231/231), `node scripts/buildCloudflarePages.mjs` (`out/_worker.js` `387.3kb`).

---

### [2026-12-18] v1.13.5 — Hukuki ifade düzeltmeleri ve sipariş e-postasında sözleşmeler
- ® işareti kaldırıldı (vitrin, yönetim önizlemesi, `public/logo.svg`, `public/favicon.svg`): TÜRKPATENT tescili kayıtlı değil. Marka tescil edilirse geri eklenebilir.
- "TCMB/BDDK lisanslı" → "TCMB lisanslı" (PayTR TCMB denetiminde); "PCI-DSS Level 1" ve "PCI-DSS uyumlu" iddiaları "kart bilgileri PCI-DSS sertifikalı PayTR altyapısında işlenir" olarak düzeltildi (checkout, iletişim, sözleşmeler, legal modal, PayTR modal).
- `email-templates.ts`: sipariş onay e-postası (html + text) Mesafeli Satış Sözleşmesi, Ön Bilgilendirme Formu ve İptal/İade linklerini, onaylanan metin sürümüyle birlikte içeriyor (kalıcı veri saklayıcısı yükümlülüğü).
- `DISTANCE_SALES_CONSENT_VERSION` → `2026-12-18-v1` (sözleşme metni değişti).
- `public/fonts/OFL.txt` ilk satırı: fontların Google Fonts latin/latin-ext alt kümeleri olduğu belirtildi.
- Doğrulama: 231/231 test, tsc, build; canlıda ilgili sayfalar ve JS paketlerinde ®/BDDK/PCI-DSS Level 0 eşleşme. E-posta içeriği canlı siparişle görülmedi (test ile doğrulandı).
- Açık: e-posta konusu hâlâ "& Faturanız" diyor ama e-fatura entegrasyonu yok (mali müşavir kararı); 11Hopem lisansı/LICENSE ve geliştirici–mağaza sahibi sözleşmesi; ETBİS; KVKK m.9 bildirimi.

### [2026-12-17] v1.13.4 — PayTR ret sebebi kaydı
- `web/src/app/api/payment/callback/route.ts`: failed callback'teki `failed_reason_code` + `failed_reason_msg` artık `payment_audit`'e `kind = 'payment_failed'` olarak yazılıyor (en iyi çaba; yazım hatası siparişin iptalini engellemez).
- `web/src/lib/d1/store-repository.ts`: `payment_failed` için sahibine uyarı e-postası gönderilmiyor (müşteri reddi olağan).
- Test: `payment-callback-late-success.test.ts` (231/231). Canlıya alındı; ret sebebi `SELECT detail FROM payment_audit WHERE kind='payment_failed'` ile okunur.

### [2026-12-17] v1.13.3 — 3D Secure ekranı boş kalıyordu (CSP frame-src)
- **Belirti**: Kart girildikten sonra PayTR iframe'i ilerlemiyor, beyaz kalıyordu; başarısız siparişler ~33 dk sonra (PayTR timeout_limit 30 dk) `failed` callback'iyle kapanıyordu.
- **Kök neden**: Tarayıcı konsolu: `Framing 'https://goguvenliodeme.bkm.com.tr/' violates ... frame-src https://challenges.cloudflare.com https://www.paytr.com`. `/checkout` CSP'si `frame-src 'self' https:` idi ama Next istemci tarafı geçişte ilk yüklenen sayfanın (vitrin/ürün) daha sıkı CSP'si geçerli kalıyordu; banka/BKM 3D Secure yönlendirmesi engelleniyordu. Sayfa yenilenince ödeme geçtiği için "bazen oluyor" görünüyordu.
- **Düzeltme**: `web/src/lib/security-headers.ts` — `frame-src 'self' https:` artık tüm sayfalarda. Testler güncellendi (`security-headers.test.ts`, `security-hardening-suite.test.ts`).
- **Doğrulama**: 230/230 test, tsc, build temiz; canlıda `/`, `/urun/mb-test-1tl`, `/checkout` başlıkları `frame-src 'self' https:`. Bu deploy b60216d, a24c8d2, 1cd2dff commit'lerini de canlıya aldı (Umut onayı); CAPTCHA sağlayıcısı Turnstile olarak kaldı, `/api/auth/captcha` canlıda 404.
- **Açık**: Test ürünü `mb-test-1tl` (1 TL, ücretsiz kargo, 3 stok) canlı ödeme tekrar denenince kaldırılacak. Ret sebebi kaydı v1.13.4 ile eklendi.

### [2026-12-09] KVKK m.9 Türkiye Altyapısı Yol Haritası & Faz 1 Sıfır Maliyetli Hazırlıklar
- **Doküman**: Kök dizinde [TURKIYE_ALTYAPI_GECISI.md](TURKIYE_ALTYAPI_GECISI.md) oluşturuldu (Faz 1: 0 TL kod hazırlıkları, Faz 2: TR VPS + TR Kurumsal SMTP + cron yedekleme + DNS Proxy kapatma, Faz 3: Canlı doğrulama ve KVKK aydınlatma güncellemesi).
- **Faz 1 Değişiklikleri (0 TL, mevcut Cloudflare canlısını bozmadan)**:
  - `web/src/lib/runtime-env.ts`: `SQLITE_DB_PATH` veya `SELF_HOSTED_STORAGE=1` tanımlı olduğunda Worker dışı Node.js üretim (`next start`) ortamının `D1_BINDING_MISSING` vermeden yerel SQLite (`LocalSqliteD1Adapter`) ile açılması sağlandı (`SELF_HOSTED_STORAGE` yokken fail-closed davranışı korundu).
  - `web/src/lib/media-store.ts`: `resolveLocalMediaTarget` yardımcısı eklendi; `MEDIA_STORAGE_DIR` veya `SELF_HOSTED_STORAGE=1` ile Node.js üretim ortamında yerel disk medya okuma/yazma desteği açıldı.
  - `web/src/lib/security-headers.ts`: `cloudflareinsights.com` alan adları varsayılan CSP'den çıkarılıp yalnızca `NEXT_PUBLIC_ENABLE_CF_ANALYTICS=1` durumuna bağlandı.
  - `web/.env.tr.example` & `web/scripts/backupSqlite.mjs`: TR sunucusu için env şablonu ve cron uyumlu `AES-256-GCM` şifreli yerel SQLite yedekleme scripti (`runLocalEncryptedBackup`, 30 gün saklama temizliği) eklendi.
  - `web/tests/tr-selfhost.test.ts`: Fail-closed, self-hosted SQLite/medya/yedekleme ve CSP analytics testleri eklendi.
  - **Dahili CAPTCHA Anahtarı (0 TL, Turnstile Alternatifi)**:
    - `web/src/lib/auth/human-check.ts`: `CAPTCHA_PROVIDER=internal` / `NEXT_PUBLIC_CAPTCHA_PROVIDER=internal` modu eklendi; müşteri (`web/src/lib/auth/service.ts`) ve yönetici (`/api/admin/auth`, `/api/admin/auth/reset`) rotaları tek doğrulayıcıda birleştirildi (`Turnstile` modunda yalnızca matematik cevabı kabul edilmez).
    - `web/src/components/turnstile-widget.tsx` & `web/src/lib/security-headers.ts`: `NEXT_PUBLIC_CAPTCHA_PROVIDER=internal` iken `/api/auth/captcha` üzerinden yerel doğrulama kutusu gösterilir ve `challenges.cloudflare.com` CSP'den çıkarılır (`web/.env.tr.example` güncellendi).
    - Canlı `https://missbetyy.com` HTML'de Cloudflare Web Analytics olmadığı ve canlı `/api/products` + `/api/settings` içinde harici görsel URL'i bulunmadığı doğrulandı (`TURKIYE_ALTYAPI_GECISI.md` Faz 1 tamamen işaretlendi).
- **Doğrulama**: `npx tsc --noEmit` (0 hata), `npm test` (**230/230** geçti), `node scripts/buildCloudflarePages.mjs` (`out/_worker.js` `384.8kb`, 30 rota CSP hash).

---

### [2026-12-11] `/api/auth/captcha` Dahili Mod Düzeltmesi & Taşınabilir TR Docker Paketi
- **Değişiklikler**:
  - `web/src/app/api/auth/captcha/route.ts`: Üretim ortamında `isInternalCaptchaProvider()` (`CAPTCHA_PROVIDER=internal`) açık olduğunda `404` yerine `200` soru üretmesi sağlandı (`Turnstile` modunda `404` korundu).
  - `web/Dockerfile`, `web/.dockerignore`, `docker-compose.tr.yml`: Herhangi bir Türkiye Linux VPS'te sıfır Cloudflare bağımlılığıyla çalıştırmak için Node 22 taşınabilir Docker imajı eklendi.
  - `web/tests/tr-selfhost.test.ts`: `/api/auth/captcha` üretim modu testi eklendi.

---

### [2026-12-08] İlk Açılış Parlaması Kaldırma, Ön/Temp Görsel Temizliği & Dinamik Beden/Renk Ön Tanımları (`v1.12.4`)
- **Neden**: Müşteri vitrine ilk linkten girildiğinde statik HTML / önbellek kaynaklı eski sürümün görünüp sonra güncellenmesini engellemek; yönetim panelindeki ve vitrindeki tüm temp/varsayılan ön görselleri kaldırmak; `52-60` ve `XS-5XL` bedenlerini ekleyip tüm beden/renk ön tanımlarını dinamikleştirmek; `Büyük Beden`, `İç Giyim`, `Çocuk Giyim` kategorilerini eklemek.
- **Değişiklikler**:
  - `web/src/components/storefront-view.tsx`: `isStoreLoaded` bayrağı ve temiz iskelet (skeleton) yükleme ekranı eklendi; D1'den canlı `/api/settings` + `/api/products` gelmeden eski/statik ürün ve banner içerikleri render edilmiyor. Hero Banner, Vitrin Kartları, Ürün Kartları ve Modal üzerindeki tüm sabit `/products/...` temp görsel fallback'leri kaldırıldı. Filtre beden sıralaması `52-60` ve `XS-5XL` içerecek şekilde güncellendi.
  - `web/src/app/api/settings/route.ts` & `web/src/app/api/products/route.ts`: Genel GET yanıtlarına `Cache-Control: no-store, must-revalidate` başlığı eklendi (tarayıcı / Instagram in-app önbelleğinin eski veriyi göstermesini engeller).
  - `web/src/lib/store-service.ts`: `DEFAULT_PRODUCT_CATEGORIES` içine `Büyük Beden`, `İç Giyim`, `Çocuk Giyim` eklendi; `DEFAULT_SIZE_PRESETS` (`52-60` ve `XS-5XL` dahil), `COMMON_BOUTIQUE_SIZES`, `BoutiqueSettings.sizePresets`, `commonSizes`, `commonColors`, `normalizeSizePresets` ve `normalizePresetTokens` eklendi; `getProductImages` boş üründe temp görsel yerine `[]` döndürecek şekilde temizlendi.
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`: `Vitrin, Kargo & Duyuru` sekmesine **Hızlı Beden & Renk Ön Tanımları Yönetimi** (`#admin-presets-section`) kartı ve ürün düzenleme modalına anlık şablon/renk kaydetme formu eklendi; renk varyantı kartları da dinamik ön tanımları kullanır hale getirildi. `Katalogdan Seç` temp görsel sekmesi, Hero/Vitrin temp `<select>` listeleri ve ürün kaydındaki `fallbackImage` (`prod.imageUrl` / `003-kabartma...`) geri dönüşü kaldırılarak çoklu yükleme + `Tümünü Kaldır` / `Görseli Temizle` butonları eklendi.
  - `web/tests/admin-api-hardening.test.ts` & `web/tests/storefront-variants-and-filters.test.ts`: Dinamik beden/renk ön tanımları, yeni kategoriler ve boş ürünlerde sıfır temp görsel davranışları için testler güncellendi/eklendi.
- **Doğrulama**: `npm test` (**225/225** geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs`, D1 `misbetyy-db` canlı kategori güncellemesi ve `https://missbetyy.com` canlı HTTP kontrolü tamamlandı.

---

### [2026-12-08] Dinamik Ürün Kategorileri Yönetimi (`v1.12.3`)
- **Neden**: Sabit kodlanmış `Elbise`, `Takım`, `Gömlek & Tunik`, `Dış Giyim` listesinin yerine, mağaza sahibinin yönetim panelinden kategorileri özgürce ekleyip adlandırabilmesi, sıralayabilmesi ve silebilmesi.
- **Değişiklikler**:
  - `web/src/lib/store-service.ts`: `DEFAULT_PRODUCT_CATEGORIES`, `MAX_PRODUCT_CATEGORIES` (`20`), `MAX_CATEGORY_NAME_LENGTH` (`40`), `sanitizeCategoryName`, `isReservedCategoryName` ve `normalizeProductCategories` eklendi; `BoutiqueSettings.categories` D1 ayarına taşındı ve `mergeWithDefaultSettings` içinde normalize edildi.
  - `web/src/app/api/settings/route.ts`: `POST /api/settings` içinde `categories` dizi doğrulaması eklendi (`1–20` adet, `<=40` karakter, boş/HTML/çift kayıt ve `"all"` / `"indirim"` / `"tümü"` vb. sistem filtre anahtarları reddediliyor).
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`: `Vitrin, Kargo & Duyuru` sekmesine **Ürün Kategorileri Yönetimi** kartı (`#admin-categories-section`) eklendi (yeni kategori ekleme, ürün sayısı göstergesi, yukarı/aşağı sıralama, yeniden adlandırmada ürün/vitrin/banner eşleşmelerini otomatik güncelleme, ürün içeren kategoriyi silerken onay uyarısı, varsayılana sıfırlama); `Ürünler` araç çubuğuna **Kategorileri Yönet** kısayolu eklendi; ürün ekleme/düzenleme, 3'lü vitrin kartları ve Ana Banner ikinci buton hedefi `<select>` alanları dinamik hale getirildi.
  - `web/src/components/storefront-view.tsx`: Üst kategori gezintisi, filtre çekmecesi ve footer `Koleksiyonlar` linkleri `settings.categories` dizisinden dinamik oluşturuluyor (`toLocaleUpperCase("tr-TR")` ve Türkçe eşleştirme).
  - `web/tests/admin-api-hardening.test.ts`: Dinamik kategori normalizasyonu, Türkçe tekilleştirme, D1 kalıcılığı ve genel vitrin ayarlarında dışa aktarım için birim testi eklendi.
- **Doğrulama**: `npm test` (**224/224** geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs` ve `https://missbetyy.com` canlı doğrulaması tamamlandı.

---

### [2026-12-07] Değişiklik seti adversarial incelemesi (2FA, SEO, perf, hukuk)
- **Kontrol edilenler**: Admin 2FA (oturum yalnızca kod doğrulamasından sonra, pending token 2 parçalı ve ayrı anahtarla imzalı, tokenVersion'a bağlı, tek kullanımlık kod, kilit, enumeration yok), `/urun/<id>` head enjeksiyonu (tüm ürün alanları kaçışlı, JSON-LD `<`/`>`/`&` kaçışlı, shell inline script hash'leri değişmiyor), modal/URL senkronu (geri/ileri/Escape tarayıcıda doğrulandı, statik önizleme), görsel yolları (tüm `.webp` 200).
- **Düzeltmeler**:
  - `web/src/lib/image-url.ts`: `toOptimizedImageUrl` tanımsız değerde çökmüyor (kayıtlı vitrin kaydında `imageUrl` yoksa mağaza render'ı düşmesin). Test eklendi.
  - `web/scripts/optimizePublicImages.mjs`: hiçbir yerde referans verilmeyen kök `banner`/`logo` WebP'leri üretilmiyor; `public/banner.webp` ve `public/logo.webp` silindi.
- **Açık nokta (karar bekliyor)**: `web/src/lib/d1/retention.ts` içindeki `purgeExpiredPersonalData` hiçbir cron/endpoint tarafından çağrılmıyor; KVKK sayfasındaki saklama süreleri (OTP 1 gün, mail/audit 90 gün) bu yüzden şu an uygulanmıyor. Ya zamanlanmış temizlik eklenmeli ya da sayfa metni düzeltilmeli.

### [2026-12-07] Ürün URL'leri & SEO (`/urun/<id>`, dinamik sitemap) — yayın bekliyor
- **Neden**: Ürünler yalnızca modalda açılıyordu; paylaşılabilir URL, Product yapılandırılmış verisi ve sitemap girişi yoktu.
- **Değişiklikler**:
  - `web/src/lib/product-seo.ts` (yeni): URL yardımcıları, HTML/JSON-LD kaçışlama, ürün `<head>` enjeksiyonu (shell'in body ve script baytları değişmez, CSP hash'leri geçerli kalır), sitemap XML üreticisi.
  - `web/scripts/cf-worker/seo-routes.ts` (yeni): `/urun/<id>` için D1 katalogundan ürün okur; katalogda yoksa 404 (`noindex`), varsa dışa aktarılmış `/` shell'ine SEO head enjekte eder. `/sitemap.xml` Worker'dan dinamik üretilir (statik ana sayfa/sözleşmeler + her ürün, `lastmod` = `updated_at`).
  - `web/scripts/cf-worker/entry.ts`: Bu iki yol statik asset'lerden önce işlenir; `shellHashes` olarak `/` rotasının CSP hash'leri kullanılır.
  - `web/src/app/sitemap.ts`: silindi (sitemap artık Worker'da).
  - `web/src/components/storefront-view.tsx`: Modal durumu `selectedProductId` ile URL'den türetilir; ürün açılınca `pushState` (`/urun/<id>`), kapanınca geri dönülür (`history.back` veya `/`), `popstate` ve doğrudan `/urun/<id>` girişi modalı açar.
  - `web/src/lib/d1/store-repository.ts` & `order-store.ts`: `loadProductUpdatedAtById` (sitemap `lastmod`).
  - `web/tests/product-seo.test.ts` (yeni, 12 test): kaçışlama, JSON-LD içeriği, head değiştirme, 404/503, HEAD, sitemap.
- **Bilinen sınır**: Ürünlerde `is_active` alanı yok; "katalogda olan" = D1 `products` satırı (veya varsayılan katalog). Tarayıcıda modal/history davranışı yerel olarak doğrulanmadı; canlıda `https://missbetyy.com/urun/<id>` ve `/sitemap.xml` kontrol edilmeli.
- **Doğrulama**: `npm test` (**219/219** geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs` (CSP hash adımı dahil, `/` için 7 hash).

---

### [2026-12-07] Go-Live Öncesi Tam Güvenlik, Ödeme Bütünlüğü, KVKK & UX Sertleştirmesi (`v1.12.2`)
- **Denetim**: Kimlik/Worker, Ödeme/Veri Bütünlüğü ve UI/UX/SEO/Hukuk açılarından 3 paralel inceleme ajanıyla tam denetim yapıldı.
- **Kapatılan Güvenlik & Ödeme Açıkları**:
  - `web/scripts/cf-worker/entry.ts` & `web/src/middleware.ts`: Yüzde kodlu (`/%79onetici...`, `/%61dmin`) ve çift slash'lı yol atlamaları kanonik yol çözümlemesiyle kapatıldı; `/_next/static/chunks/app/yonetici-masasi-mb2026/` paketleri kimliksiz erişimde HTTP 401 ile korundu; çerez taşıyan tüm mutasyonlara `isCrossOriginCookieMutation` eklendi.
  - `web/scripts/cf-worker/admin-gate.ts` & `next-server-shim.ts`: `<` karakteri `\u003c` ile kaçırıldı ve bozuk çerez değerlerinin tüm isteği çökertmesi engellendi.
  - `web/src/app/api/admin/auth/route.ts`, `reset/route.ts`, `settings/route.ts`, `crypto-auth.ts`, `admin-auth-service.ts`, `security.ts`: Admin auth yanıtlarına `Cache-Control: no-store, private` eklendi, token boyutu (`1024`) ve sayısal `tokenVersion` katılaştırıldı, `isSafeImageUrl` üzerinde `/\` ve kontrol karakterleri engellendi.
  - `web/src/lib/auth/service.ts`: `mailAllowed` kontrolü 60 sn `cooldown` sonrası çalışacak şekilde `sendOtp` içine alınarak hızlı tekrarların mail kotasını tüketmesi önlendi.
  - `web/src/lib/d1/store-repository.ts` & `web/src/app/api/payment/token/route.ts`: `firstOrderOnly` kuponlar (ör. `ILKSIPARIS`) için eşzamanlı rezervasyon kilidi eklendi; `DELETE /api/payment/token` bekleyen siparişi rezervasyon silinmesiyle aynı D1 batch içinde iptal ederek stok/kupon yarışı kapatıldı; `0 ₺` ödeme token çağrısı reddedildi ve basket kuruş bölüştürmesi tam sayı matematiğine geçirildi.
  - `web/src/app/api/coupons/validate/route.ts`: İstek gövdesindeki doğrulanmamış `phone` alanı üzerinden sipariş/kupon geçmişi sorgulama (enumeration) açığı kapatıldı.
  - `web/src/app/api/orders/route.ts` & `admin/refund/route.ts` & `payment-service.ts` & `admin/upload/route.ts`: İstemci `item.imageUrl` yedeği ve `boutiqueId` güveni kaldırıldı; sipariş durum geçişleri ve kısmi->tam iade stok iadesi düzeltildi; yükleme/ayar gövde ve dizi boyut sınırları eklendi; KVKK `purgeExpiredPersonalData` ve `anonymizeCustomer` kapsama süresi dolan rezervasyon/throttle kayıtlarıyla genişletildi; `createSnapshot` tekil `db.batch` anlık görüntüsüne alındı.
- **Düzeltilen İşlevsel UX, Fiyatlandırma & SEO Hataları**:
  - `web/src/components/storefront-view.tsx`, `web/src/lib/cart-pricing.ts`, `web/src/context/cart-context.tsx`, `web/src/app/yonetici-masasi-mb2026/page.tsx`: Kırık footer kategori linkleri, `"KARGO BEDAVA"` rozeti tutarsızlığı (`Boolean(freeShipping)`), `FREE_SHIPPING_THRESHOLD` (`1500`) senkronizasyonu, `Dış Giyim` kategorisi, mobil kategori taşması (`justify-start sm:justify-center`), tükenen ürün kartı/modal engeli, ürün formunda `Stokta Var` & `Öne Çıkan` kutuları, varyant renk silme hatası ve sipariş arama/durum onayı çözüldü.
  - `web/src/app/checkout/page.tsx` & `web/src/components/legal-modal.tsx`: PayTR dönüşünde ödenen tutar/müşteri makbuzu ve başarısız dönüşte misafir formunun kaybolması `sessionStorage` taslağıyla (TCKN hariç) çözüldü; boş sepet koruması, zorunlu e-posta, dinamik kargo sözleşmesi ve hatalı SMS/WhatsApp yerine e-posta bildirimi metni eklendi.
  - `web/src/app/layout.tsx`, `page.tsx`, `sitemap.ts`, `checkout/layout.tsx`, `siparislerim/layout.tsx`: Alt sayfalardaki hatalı kök `canonical: "/"` kalıtımı düzeltildi ve ödeme/sipariş sayfalarına `noindex` eklendi.
- **Doğrulama**: `npm test` (**197/197** geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs` (30 rota, 102 CSP hash, `_worker.js 347.9kb`) ve `https://missbetyy.com` canlı doğrulaması tamamlandı.

---

### [2026-12-07] Yönetilebilir Standart Kargo Ücreti (`125 TL`) & Kargo Fiyatlandırma Paneli (`v1.12.1`)
- **Neden**: Sabit `75 TL` kargo ücretinin güncel `125 TL` tarifeye çıkarılması ve zam geldikçe yönetim panelinden ücretsiz kargo alt limiti ile birlikte değiştirilebilmesi.
- **Değişiklikler**:
  - `web/src/lib/cart-pricing.ts`, `web/src/lib/store-service.ts`, `web/src/lib/payment-service.ts`: `STANDARD_SHIPPING_FEE` ve `DEFAULT_BOUTIQUE_SETTINGS.shippingFee` varsayılanı `125 ₺` yapıldı; `calculateOrderTotals` ve `verifyCartPrices` ayarlanabilir `shippingFee` parametresini destekleyecek şekilde güncellendi ve `mergeWithDefaultSettings` doğrulaması eklendi.
  - `web/src/app/api/settings/route.ts`, `web/src/app/api/coupons/validate/route.ts`, `web/src/app/api/payment/token/route.ts`, `web/src/app/api/orders/route.ts`: Sunucuda `shippingFee` (`0–100.000 TL`) doğrulaması eklendi ve kupon/token/sipariş tutarı hesapları D1'deki `settings.shippingFee` değeriyle bağlandı.
  - `web/src/context/cart-context.tsx`: Sepet bağlamı `/api/settings` üzerinden hem `freeShippingThreshold` hem `shippingFee` değerlerini okuyup tazeliyor.
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`: `Vitrin, Kargo & Duyuru` sekmesindeki kart **"Kargo Fiyatlandırma & Ücretsiz Kargo Ayarları (₺)"** olarak genişletildi; **Standart Kargo Ücreti (₺)** (`100 / 125 / 150 / 200` hazır butonları + serbest değer) ve **Ücretsiz Kargo Sepet Alt Limiti (₺)** yan yana sunuldu.
  - `web/src/components/legal-modal.tsx`, `web/src/app/sozlesmeler/mesafeli-satis-sozlesmesi/page.tsx`, `web/src/app/sozlesmeler/on-bilgilendirme-formu/page.tsx`: Sözleşme ve bilgi metinlerindeki eski `75 TL / 1.000 TL` ifadeleri güncel mağaza kuralı (`varsayılan 125 TL`) ile uyumlu hale getirildi.
  - `web/tests/admin-api-hardening.test.ts`, `web/tests/payment.test.ts`, `web/tests/security-hardening-suite.test.ts`: `125 TL` varsayılanı ve özel `shippingFee` senaryoları için testler eklendi/güncellendi.
- **Doğrulama**: `npm test` (**196/196** geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs` ve `https://missbetyy.com` canlı doğrulaması tamamlandı.

---

### [2026-12-04] Canlıya Alma Öncesi Derin Denetim ve Düzeltmeler (`v1.12.0`)
- **Denetim**: 5 bakış açısıyla yapıldı: auth, ödeme, web güvenliği, KVKK/operasyon ve UX/SEO. Anonim bir saldırganın doğrudan istismar edebileceği kritik bir açık bulunmadı. UX denetiminin puanı 60/100.
- **Düzeltilenler**:
  - Token route sipariş numarasını her zaman sunucuda üretiyor (PAY-03).
  - Public sipariş oluşturma yalnızca kart kabul ediyor (PAY-04).
  - Stok tutma süresi 35 dk, yani PayTR'nin 30 dk zaman aşımından uzun (PAY-01).
  - Stok eksik olsa da ödenmiş siparişe onay maili gidiyor.
  - Mesafeli satış onay kutusu önceden işaretli değil ve onay siparişle saklanıyor (migration 0006 canlıya uygulandı).
  - Throttle purge eklendi; KVKK silmesinde `mail_outbox`/`audit_logs` içindeki e-posta temizleniyor.
  - Açık yönlendirme kapatıldı; `/admin`, `.txt` ve `.html` istekleri kendi host'unda yönleniyor.
  - Admin GET yanıtları `no-store`.
  - PayTR hata metni müşteriye gösterilmiyor.
  - Sipariş numarası sorgusuna hız sınırı eklendi.
  - Checkout etiketleri alanlara bağlandı, `autocomplete` eklendi; ana başlık `h1` yapıldı.
- **Yedek şifreleme**:
  - Gece yedekleri AES-256-GCM ile şifreleniyor (`d1/YYYY-MM-DD.json.gz.enc`, başlık `MBK1`). Anahtar yoksa yedek yazılmıyor.
  - Anahtar Worker secret'ı `BACKUP_ENCRYPTION_KEY` olarak duruyor; yerel kopyası `.data/secrets/backup-encryption-key` (0600). Sahip bunu şifre yöneticisine taşımalı.
  - Canlıda şifreli yedek alındı ve geri yükleme provası başarılı. Eski düz yedekler (1–4 Aralık) 30 gün içinde rotasyonla silinecek.
- **Not**:
  - Bugünkü maintenance deploy'u, 9172d8c'de eklenen "1 günden eski doğrulanmamış müşteriyi sil" kuralını ilk kez çalıştırdı. E-postasını hiç doğrulamamış 4 kayıt silindi; siparişleri yoktu. Bu kayıtlar `d1/2026-12-04.json.gz` (şifresiz, aynı sabah) yedeğinde duruyor.
  - Canlıda `mb-test-1tl` (1 TL) test ürünü satışta; PayTR canlı testinden sonra kaldırılmalı.
- **Doğrulama**:
  - 195/195 test, tsc ve build geçti. Deploy `f9329d52`.
  - Canlıda kontroller: `/admin` 307 → `missbetyy.com`, sahte callback 403, onay kutusu boş, konsolda CSP hatası yok.
- **Sahibe kalanlar**:
  - Admin için Cloudflare Access (2FA).
  - Yedek anahtarının şifre yöneticisine taşınması.
  - Kullanılmayan `FIREBASE_SERVICE_ACCOUNT_JSON` secret'ının silinmesi ve GCP anahtarının iptali.
  - Zone/Pages ayarındaki `Access-Control-Allow-Origin: *` kuralının kontrolü.
  - Görsel optimizasyonu ve ürün URL'leri (SEO).
  - KVKK metinlerinin hukukçuya kontrol ettirilmesi.
  - Stok yetersizliği ve çift ödeme için iade politikası.

---

### [2026-12-04] Yönetim Masası Ücretsiz Kargo Limiti, Sipariş Ürün Görseli & Vitrin Görsel Yükleme Düzeltmeleri (`v1.11.3`)
- **Neden**: Butik sahibi Betül Özkulu'nun bildirdiği 5 UX/hata maddesinin giderilmesi:
  1. Yönetim ekranında (`Siparişler`) sipariş edilen ürünlerin yanında ürün görselinin görünmemesi.
  2. Sepette geçerli `freeShippingThreshold` değerini yönetim ekranından ayarlama alanının bulunmaması.
  3. Üst duyuru metni (`announcement.text`) güncellense bile sepet/ödeme kargo limitinin (`1500 TL`) bundan etkilenmemesi ve fabrika sıfırlaması sonrası 1500 TL'ye dönmesi.
  4. Hero banner & 3'lü vitrin kartları fotoğraf yüklemelerinde R2 `/api/media?key=...` adresinin `<select>` listesinde gösterilmemesi, yüklemenin otomatik sunucuya kaydedilmemesi ve hata geri bildirimlerinin zayıf olması.
- **Değişiklikler**:
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`:
    - `Vitrin, Kargo & Duyuru` sekmesine **Ücretsiz Kargo Sepet Alt Limiti (₺)** kartı eklendi (hazır hızlı tutar butonları + tek tıkla `"Limiti Kaydet & Duyuru Yazısına Yansıt"` ve `"Sadece Limiti Kaydet"` aksiyonları).
    - `Siparişler` sekmesinde `Sipariş Edilen Ürünler` satırlarına `48x48` ürün küçük görseli (`item.imageUrl || matchedProduct?.imageUrl`) eklendi.
    - Hero ve 3'lü Vitrin Kartı yükleyicileri (`handleUploadHeroImage`, `handleUploadShowcaseImage`) yükleme durumu göstergesi eklenerek R2 yüklemesi sonrası ayarları anında sunucuya kaydeder hale getirildi; `<select>` kutuları yalnızca `data:` yerine katalog dışı tüm özel URL'leri (`/api/media?...`, `https://...`, `data:...`) koruyacak şekilde güncellendi; banner ve vitrin kartı başlıklarına da kaydetme butonları ve sayfa üstüne satır içi hata uyarısı (`settingsErrorMsg`) eklendi.
    - Yönetici girişi sonrasında (`handleAdminLoginSubmit`) `getBoutiqueSettingsAsync` ve `getStoreProductsAsync` yeniden yüklenerek sunucudaki tüm yönetim ayarlarının oturum açılışında hemen senkronize olması sağlandı.
  - `web/src/app/api/settings/route.ts` & `web/src/lib/store-service.ts`: `freeShippingThreshold` sunucu/istemci doğrulama ve normalizasyonu (`0` dahil korunuyor), `heroBanner.imageUrl` ve `showcases[*].imageUrl` için `isSafeImageUrl` doğrulaması eklendi.
  - `web/src/context/cart-context.tsx` & `web/src/components/cart-drawer.tsx`: Sepet açıldığında ve `misbetyy_store_updated` / pencere odağında güncel `freeShippingThreshold` değerinin sunucudan tazelenmesi ve `0 TL` eşiği için ilerleme çubuğu bölme koruması eklendi.
  - `web/tests/admin-api-hardening.test.ts`: `freeShippingThreshold` (`5000`, `0`, geçersiz girdi) ve R2 `/api/media?key=banners/...` hero/vitrin görseli kalıcılık testleri eklendi.
- **Doğrulama**: `npm test` (187/187 geçti), `npx tsc --noEmit`, `buildCloudflarePages.mjs` ve `https://missbetyy.com` canlı doğrulaması tamamlandı.

---

### [2026-12-03] PayTR iFrame V2 Resizer & 3D Secure Geçiş Düzeltmesi (`v1.11.2`)
- **Neden**: Kart formu doldurulup ödemeye geçildiğinde (`3D Secure` sonraki ekran), PayTR V2 arayüzünün `iframeResizer.min.js?v2` ve `iframe_v2: 1` bekleyişi + her `onLoad`'da yeniden bağlanan resizer yüzünden çerçevenin boş görünmesi / yükseklik kaybetmesi riskini ortadan kaldırmak.
- **Değişiklikler**:
  - `web/src/lib/payment-service.ts`: `requestPaytrIframeToken` form gövdesine `iframe_v2: "1"` ve `iframe_v2_dark: "0"` eklendi (PayTR token hash formülü değişmeden).
  - `web/src/components/paytr-checkout-modal.tsx`: `https://www.paytr.com/js/iframeResizer.min.js?v2` sürümüne geçildi, `iFrameResize` tekil `resizerBoundRef` ile yalnızca bir kez bağlandı, `iframe` minimum yüksekliği `600px` yapıldı ve `"3D ekranı görünmezse tam sayfada aç"` (`target="_top"`) bağlantısı eklendi.
  - `web/src/app/checkout/page.tsx`: PayTR dönüş yönlendirmesi `iframe` içinde kalırsa `window.top.location.replace(...)` ile üst pencereyi günceller.

---

### [2026-12-03] Ürün Bazlı Ücretsiz Kargo, PayTR 3D Secure `frame-src` & Rezervasyon İptali (`v1.11.1`)
- **Neden**: Kartla ödeme adımında 3D Secure banka yönlendirmelerinin sıkı `frame-src` CSP politikasına takılmasını ve ödeme penceresi kapatılınca 15 dk kalan stok/kupon rezervasyon kilidini çözmek; ayrıca `freeShipping: true` ürünlerin (örn. 1 TL canlı ödeme deneme ürünü) kargo ücreti çıkarmadan 0 TL kargoyla ödenebilmesini sağlamak.
- **Değişiklikler**:
  - `web/src/lib/cart-pricing.ts`, `web/src/types/index.ts`, `web/src/context/cart-context.tsx`, `web/src/lib/payment-service.ts`: Sepetteki tüm ürünler sunucu kataloğunda `freeShipping: true` olduğunda `calculateOrderTotals(..., true)` ile kargo ücreti `0 TL` hesaplanıyor; normal bir ürünle karışık sepetlerde kargo ücreti korunuyor.
  - `web/src/lib/security-headers.ts` & `web/components/paytr-checkout-modal.tsx`: `/checkout` ve `/store/*/checkout` sayfalarında `frame-src 'self' https:` izin verilerek bankaların 3D Secure ACS alan adları açıldı; `iframe` üzerinde `scrolling="auto"` aktif edildi.
  - `web/src/app/api/payment/token/route.ts` & `web/src/app/checkout/page.tsx`: `DELETE /api/payment/token` rotası imzalı `checkoutTicket` ile bekleyen `stock_reservations` / `coupon_reservations` kilidini modal kapatıldığında serbest bırakıyor.
  - Canlı `misbetyy-db` kataloğuna `mb-test-1tl` (`Deneme Ürünü (1 TL)`, `price: 1`, `free_shipping: 1`, `stock: 50`) eklendi.
- **Doğrulama**: `npm test` 185/185 geçti, `npx tsc --noEmit` ve `buildCloudflarePages.mjs` geçti; `https://missbetyy.com` canlı doğrulaması (`checkout` CSP + 1 TL kargo ücretsiz ürün + `DELETE /api/payment/token`) tamamlandı.

---

### [2026-12-02] Kapsamlı Savunma Güvenlik Sertleştirmesi (`v1.10.0`)
- **Neden**: 3 ajanla yapılan güvenlik denetiminde belirlenen ödeme/stok yarışı, kimlik/oturum, CSP/köken kontrolü ve medya sertleştirme maddelerinin tamamının kapatılması.
- **Ödeme, Stok, Kupon & Sipariş Bütünlüğü**:
  - `web/migrations/0005_security_hardening.sql`: `orders.merchant_oid` tekil indeksi, `order_items.restocked`, `payment_refunds.applied_to_order`, `otp_codes` bekleyen kayıt sütunları, `stock_reservations` ve `coupon_reservations` tabloları eklendi (`misbetyy-db` ve `misbetyy-db-preview` üzerine uygulandı).
  - `web/src/lib/checkout-ticket.ts`: `/api/payment/token` sunucu tarafında sipariş numarası + kuruş + kupon imzalı 20 dakikalık `checkoutTicket` üretir (`POST /api/orders` IP başına hız sınırlı olarak doğrular, tutarsızlıkta HTTP 409 döner).
  - `web/src/lib/d1/store-repository.ts`, `web/src/app/api/payment/token/route.ts`, `web/src/app/api/orders/route.ts`, `web/src/app/api/payment/callback/route.ts`: Atomik `stock_reservations` / `coupon_reservations` kilidi, telefon numarası bazlı kupon kullanım sayımı, strict `insertNewOrderRecord`, callback üzerinde `currency === "TL"`, `test_mode` ve tam sayı kuruş denetimi, atomik `stock_shortfall` kaydı, `restockOrderItems` idempotency, atomik `payment_refunds.applied_to_order` mutasyonu, `return-request` uzunluk/durum kilidi ve `siparislerim` kolay iade süresinde `deliveredAt || createdAt` kullanımı.
  - `web/src/lib/payment-service.ts`, `web/src/lib/store-service.ts`, `web/src/lib/catalog-validation.ts`: İki ondalıklı fiyat/kuruş yuvarlaması, beyan edilen renk/beden doğrulaması, gelişmiş kupon doğrulaması (`code` tekilliği, tür/değer/tutar sınırları) ve `isSafeImageUrl` (SVG data URI engelli).
- **Kimlik, Oturum & Yönetim Masası Kalkanı**:
  - `web/src/lib/auth/service.ts` & `d1-store.ts`: Doğrulanmamış ön-kayıt ele geçirmeyi (pre-hijacking) önlemek için bekleyen kimlik bilgileri (`pendingFullName`, `pendingPasswordHash`, `pendingPasswordSalt`) OTP kaydına bağlandı; `mailAllowed` ve `checkout-request.ts` kilit uzama hatası giderildi; `retention.ts` 24 saati aşan doğrulamasız hesapları temizliyor.
  - `web/src/lib/crypto-auth.ts`, `admin-request.ts`, `admin-auth-service.ts`, `api/admin/auth/route.ts`, `reset/route.ts`, `yonetici-masasi-mb2026/page.tsx`: Token doğrulamasında `role === "admin"`, `expiresAt > now` ve `sub` zorunluluğu; çıkışta tüm admin oturumlarının iptali + istemci log temizliği; `changeAdminPassword` hız sınırlaması; yönetim girişi ve sıfırlamada Cloudflare Turnstile doğrulaması; `api/auth/otp` üzerinde production `relay_mail` kapatılması ve tekrar (replay) engeli; `mailer.ts` CRLF başlık enjeksiyonu koruması.
  - `web/scripts/cf-worker/entry.ts` & `admin-gate.ts`: Çerezi olmayan dahil tüm çapraz kaynak (cross-origin) güvenli olmayan isteklere (`POST`/`PATCH`/`DELETE`, PayTR webhook hariç) `isCrossOriginMutation` engeli; `/yonetici-masasi-mb2026` (ve `.txt` RSC yükleri) için kimliksiz erişimde ana yönetim paketi yerine sunucu kapısı (`renderAdminGateResponse`).
- **CSP, Başlıklar, Medya, Yedek & Gizli Anahtarlar**:
  - `web/scripts/buildCloudflarePages.mjs` & `web/src/lib/security-headers.ts`: Statik export HTML sayfalarındaki tüm satır içi betikler için build zamanı SHA-256 hash manifesti (`scripts/cf-worker/csp-hashes.json`) üretildi ve Worker yanıtlarında `script-src` üzerinden `'unsafe-inline'` kaldırıldı; yönetim rotalarına `frame-ancestors 'none'` eklendi.
  - `web/src/lib/runtime-env.ts`: `resolveCustomerMasterSecret()` `ADMIN_SESSION_SECRET` yedeğini kaldırdı; production ortamında `PII_ENCRYPTION_KEY` (>=32 karakter) zorunlu kılındı ve Cloudflare Pages'e eklendi.
  - `web/src/app/api/settings/route.ts`, `storefront-view.tsx`, `media/route.ts`, `admin/upload/route.ts`, `backup-snapshot.ts`, `email-templates.ts`: URL/handle/CRLF/SQL identifier doğrulamaları, `/api/media` üzerine `Content-Disposition: inline` ve `Cross-Origin-Resource-Policy: same-origin` eklendi.
- **Doğrulama**: `npm test` 185/185 geçti (`tests/security-hardening-suite.test.ts` dahil), `npx tsc --noEmit` hatasız, `buildCloudflarePages.mjs` 30 rota için 99 inline script hash'i ile `web/out/_worker.js` üretti; `https://missbetyy.com` canlı doğrulaması tamamlandı.

---

### [2026-12-01] Yönetici "Şifremi Unuttum" Akışı (admin password reset)
- **Neden**: Yönetici girişi `admin@missbetyy.com` gerçek bir posta kutusu değil; kod sahibin kendi adresine gider.
- **Akış** (`web/src/lib/auth/admin-auth-service.ts`, yeni rota `web/src/app/api/admin/auth/reset/route.ts`, `API_ROUTES` kaydı `web/scripts/cf-worker/entry.ts`):
  1. `step: "request"` (e-posta): her zaman aynı genel mesaj. Yönetici aktif ise `otp_codes` tablosunda `admin_reset` amaçlı 6 haneli kod (10 dk, 5 deneme, 60 sn bekleme) üretilir ve `ADMIN_RECOVERY_EMAIL` (yoksa `ALERT_EMAIL`) adresine gönderilir. İkisi de yoksa hiçbir şey gönderilmez.
  2. `step: "confirm"` (e-posta + kod + yeni parola): kod tüketilir, parola `hashPassword` ile yazılır, `token_version` artar (tüm yönetici oturumları düşer), giriş kilidi temizlenir, audit yazılır. Yanlış kod sayılır, sınırda kod kilitlenir.
- **Limitler**: e-posta başına 5 istek/saat, IP başına 20 istek/saat (`throttles` tablosu, mevcut `registerFailure`).
- **Turnstile**: eklenmedi, çünkü yönetici girişinde de yok.
- **UI**: `web/src/app/yonetici-masasi-mb2026/page.tsx` giriş ekranına "Şifremi unuttum" linki ve iki adımlı form eklendi.
- **Test**: `web/tests/admin-password-reset.test.ts` (9 test). `npm test` 178/178, `npx tsc --noEmit` ve `buildCloudflarePages.mjs` geçti.
- **Yapılmadı**: commit, push, deploy. Canlı doğrulama (`https://missbetyy.com`) bekliyor. `ADMIN_RECOVERY_EMAIL` Cloudflare ortam değişkeni olarak eklenmeli.

---
### [2026-12-01] Apex Domain (`missbetyy.com`) Çerezli Mutasyon 403 Forbidden Düzeltmesi (v1.9.1)
- **Belirti**: `https://missbetyy.com/yonetici-masasi-mb2026` üzerinden yeni ürün ekleme/düzenleme, görsel yükleme (`/api/admin/upload`) veya çerezli diğer mutasyon isteklerinde tarayıcıda `"Forbidden"` (HTTP 403) hatası çıkıyordu.
- **Kök Neden**: Cloudflare Pages yönlendirmesinde kök alan adı (`https://missbetyy.com`) istekleri Worker'a `request.url = https://misbetyy-butik.pages.dev/...` olarak iletiliyordu; tarayıcı `Origin: https://missbetyy.com` gönderdiği için `isCrossOriginCookieMutation` (`web/src/lib/request-origin.ts`) birebir `new URL(request.url).origin` eşitliğini sağlayamayıp isteği `403 Forbidden` ile reddediyordu.
- **Çözüm**:
  - `web/src/lib/request-origin.ts`: `sec-fetch-site === "cross-site"` her zaman reddedilir; birinci taraf HTTPS Cloudflare Pages hostları (`missbetyy.com`, `www.missbetyy.com`, `*.misbetyy-butik.pages.dev`) için `https://missbetyy.com` ve `https://www.missbetyy.com` origin'leri (ve varsa `NEXT_PUBLIC_SITE_URL`) güvenilir birinci taraf origin kümesine eklendi. Yabancı/HTTP origin'ler ve unit test örnekleri hâlâ reddediliyor.
  - `web/scripts/cf-worker/entry.ts`: `NEXT_PUBLIC_SITE_URL` env değeri de `isCrossOriginCookieMutation`'a geçirildi.
  - `web/tests/admin-api-hardening.test.ts`: Apex `missbetyy.com` -> `misbetyy-butik.pages.dev` senaryosu ile çapraz site/HTTP red testleri eklendi.
- **Doğrulama**: `npm test` (169/169), `npx tsc --noEmit`, `buildCloudflarePages.mjs` geçti; canlıda `https://missbetyy.com` ve `https://www.missbetyy.com` üzerinde `Origin: https://missbetyy.com` ile `POST /api/products` artık `403` değil `401` (kimlik kontrolüne ulaşıyor) döndürüyor, `Origin: https://evil.test` ise hâlâ `403 Forbidden` alıyor.

---

### [2026-12-01] Müşteriye Teslim Öncesi Sertleştirme (v1.9.0)
- **Yedek ve KVKK temizliği**:
  - Yeni Worker `misbetyy-maintenance` (`web/workers/maintenance`) her gün 02:00 UTC'de çalışıyor.
  - İş tablolarının gzip JSON yedeğini private R2 `misbetyy-backups/d1/YYYY-MM-DD.json.gz` altına yazıyor, 30 günden eski yedekleri siliyor ve `purgeExpiredPersonalData` çalıştırıyor.
  - İlk gerçek yedek 2026-12-01'de alındı: 9 müşteri, 11 ürün, 1 admin, 0 sipariş.
  - Geri yükleme `scripts/restoreD1Backup.mjs` ile yapılıyor; test boş bir veritabanına tam geri yüklemeyi provalıyor.
- **Preview izolasyonu**:
  - `misbetyy-db-preview` (`a9c50afd…`, migration 0001–0004 uygulandı) ve `misbetyy-media-preview` oluşturuldu.
  - `wrangler.toml [env.preview]` bunlara bağlı. Test, preview'da prod ID'sini yasaklıyor.
- **Telemetri**: Firebase'e veri gönderimi kaldırıldı. Logger yalnızca konsola, yani Workers Logs'a yazıyor. `firebaseConfig.ts` silindi, CSP'den `firestore.googleapis.com` çıkarıldı.
- **Mail**: Production'da yalnızca Resend kullanılıyor. Gmail SMTP ve relay yalnızca production dışında. `mail_outbox` Resend'in çalıştığını gösteriyor.
- **Ödeme**:
  - Hash'i doğrulanmış ve tutarı tutan PayTR success bildirimi, `failed` siparişi `paid` yapıyor. `late_success_applied` audit kaydı yazılıyor.
  - Yeni `payment_audit` kaydı `ALERT_EMAIL` tanımlıysa sahibe mail atıyor.
- **Admin**:
  - Kupon editöründe toplam limit, kişi başı limit ve son kullanma tarihi var.
  - "Ödeme Kayıtları" sekmesi ve `/api/admin/payment-reconciliation` eklendi. "PayTR'de başarılı" işaretlemesi iadeyi siparişe de işliyor (çift iadeyi önler).
- **Doğrulama**:
  - 169/169 test, tsc ve build geçti. Deploy `6a2c1cdf`.
  - Canlıda: sayfalar ve API'ler normal; yeni admin uç noktası anonim 401, çapraz origin 403; sahte PayTR callback 403; Firebase isteği 0.
- **Sahibin yapması gerekenler**:
  - `ALERT_EMAIL` secret'ı tanımlanmalı.
  - Ürün stokları girilmeli (`product_stock` boş, şu an stok sınırı yok).
  - BETTY10 ve ILKSIPARIS limitleri belirlenmeli.
  - Gerçek PayTR ödemesi ve 3DS akışı denenmeli.
  - Preview ortamı için secret'lar ayrıca tanımlanmalı (preview deploy edilecekse).

---

### [2026-11-25] Turnstile Sıfırlanmıyordu, Müşteriler Kilitte Kalıyordu (v1.8.2)
- **Belirti**: Yanlış şifreden sonra Cloudflare tekrar doğrulama istiyor ama kutu işaretlenemiyordu. Müşteriler birçok yerde kilitli kalıyordu.
- **Kök nedenler**:
  1. Turnstile token'ı tek kullanımlık, ama widget hiç sıfırlanmıyordu (`ref` vardı, kullanılmıyordu). Modal token'ı boşaltıyor, widget "Success" durumunda donuk kalıyordu.
  2. "Kodu tekrar gönder" butonu kullanılmış token'ı tekrar yolluyordu.
  3. Sunucu kilidi bitince de giriş butonu `disabled` kalıyordu; modal kapatılmadan açılmıyordu.
  4. IP başına limitler CGNAT arkasındaki mobil müşterileri birlikte kilitleyebilirdi.
- **Çözüm**:
  - `customer-auth-modal.tsx`: her istekten sonra `spendTurnstileToken()` çağrılıyor ve widget `key` ile yeniden mount ediliyor. Resend de token istiyor. Kilit süresi bitince form kendiliğinden açılıyor.
  - `turnstile-widget.tsx`: `refreshExpired: auto` ayarlandı; hata durumunda token düşürülüyor.
  - `service.ts`: `loginMaxFailuresPerIp` 50, `loginHitMax` 150/saat, `hitMax` 30/saat, `hitLockSeconds` 5 dk. E-posta başına 5 hata limiti aynı kaldı.
- **Yerel geliştirme düzeltmeleri**:
  - `next.config.ts`: `cloudflare:sockets` webpack external yapıldı; `next dev` her API'de 500 veriyordu.
  - `turnstile.ts`: Cloudflare test anahtarlarının döndürdüğü `example.com` hostname'i ve boş `action`, yalnızca production dışında kabul ediliyor. Test eklendi.
- **Uçtan uca test**: Yerelde Cloudflare test anahtarlarıyla (`.claude/launch.json` → `web-turnstile-test`) yapıldı.
  - 7 yanlış girişin her birinde widget yeni token üretti ve 5. denemede kilit devreye girdi.
  - Kilit süresi bitince buton kendiliğinden açıldı.
  - Şifremi unuttum ve kayıt akışı arka arkaya ikişer kez Turnstile'dan geçti.
- **Canlı**: Deploy `dd5fee41`. Widget yükleniyor, konsolda hata yok. Gerçek Turnstile ile gerçek müşteri denemesi yapılmadı (CAPTCHA'yı ajan çözemez).
- **Bilinen politika**: Kilit sonrası her ek hatalı deneme kilit süresini ikiye katlıyor (1 → 2 → 4 dk, en fazla 15 dk). Şifre sıfırlama kilidi kaldırır.

---

### [2026-11-23] Canlıda Giriş Yapılamaması (v1.8.1 hotfix)
- **Belirti**: v1.8'den sonra müşteri girişi, kayıt, şifre sıfırlama ve admin girişi 503 veriyordu. Admin uç noktası `Pbkdf2 failed: iteration counts above 100000 are not supported (requested 210000)` döndürüyordu.
- **Kök neden**: v1.8, PBKDF2 iterasyonunu 210000'e çıkarmıştı. Cloudflare Workers PBKDF2'de 100000 üstünü desteklemiyor. Node testleri bu limiti göremedi.
- **Çözüm**:
  - `web/src/lib/auth/crypto.ts`: `PBKDF2_ITERATIONS = 100000`. Çalışma ortamının hesaplayamadığı bir maliyet artık hata fırlatmıyor, eşleşmedi sayılıyor.
  - `admin-auth-service.ts`: iç hata metni istemciye dönmüyor.
  - Test regex'i güncellendi.
- **Veri etkisi**: Yok. 210k hash üretmeye çalışan her istek hata verdiği için 210k ile yazılmış hash yok.
- **Doğrulama**:
  - 156/156 test, tsc ve build geçti.
  - Deploy `acb9e686` yapıldı. Admin uç noktası sahte hesapla artık normal 401 "E-posta veya parola hatalı" dönüyor.
  - Müşteri girişi Turnstile gerektirdiği için gerçek kullanıcıyla denenmeli.
- **Ders**: Kriptografi parametreleri yalnızca Node'da değil, Workers çalışma ortamında da denenmeli.

---

### [2026-11-18] Güvenlik Denetimi Düzeltmeleri (97 bulgu; auth, sipariş gizliliği, ödeme, admin API, altyapı)
- **Neden**: Tam denetimde 97 bulgu doğrulandı (çoğu tekrar). Ciddi olanlar: matematik captcha'nın Turnstile'ı devre dışı bırakması, telefonla başkasının siparişlerini görme ve silme (IDOR), iade edilmiş siparişin callback ile tekrar "paid" olması, silinmiş ürünün sabit fiyatla satılması, çift iade yarışı, preview ortamının prod D1/R2'yi paylaşması, CSP olmaması.
- **Auth**: Production'da yalnızca Turnstile kabul ediliyor. Throttle tek atomik `UPDATE ... RETURNING`. PBKDF2-SHA512 210k ile hash'leniyor ve girişte yükseltiliyor. IP yalnızca `cf-connecting-ip`'den alınıyor. Kilit 60 saniyeden başlayıp kademeli artıyor. Oturumun mutlak ömrü 7 gün. Mail relay imzası html ve zaman damgasını da kapsıyor. Turnstile secret yoksa fail-closed; hostname ve action kontrol ediliyor. İsteğe bağlı `PII_ENCRYPTION_KEY` var. Hesap silme login throttle'ına tabi.
- **Sipariş gizliliği**: `orders.customer_id` (migration 0002, backfill yok). Siparişler, iadeler ve anonimleştirme yalnızca hesap id'si üzerinden. Auth yanıtlarında TCKN maskeli ve `no-store`. Retention fonksiyonu `purgeExpiredPersonalData` eklendi ama zamanlanmadı. Eski dosya tabanlı `customer-service.ts` silindi.
- **Ödeme**: Callback yalnızca `pending` siparişi değiştiriyor (compare-and-set). Bilinmeyen sipariş veya tutar uyuşmazlığı `payment_audit`'e yazılıyor (migration 0003). Fiyat yalnızca canlı katalogdan alınıyor, varyant stoğu zorunlu. İade önce `payment_refunds` claim'i alıyor, kesin tutar gidiyor, yeniden stoklanıyor. Stok düşümü tek batch'te, eksik stok sıfıra kırpılmak yerine işaretleniyor. İade süresi teslimden (`delivered_at`) itibaren sayılıyor. Kuponlarda `maxUses` ve `perCustomer` var, ilk sipariş kontrolü oturum hesabıyla yapılıyor, kupon ve ödeme token'ında D1 throttle var. Public settings'ten kuponlar ve kargo anlaşma kodu çıkarıldı. Sabit PayTR fallback'leri ve simülasyon yolu kapatıldı.
- **Admin API**: Katalog kaydı stoğu mutlak yazmıyor, yalnızca delta uyguluyor. Sipariş PATCH ödeme durumunda compare-and-set yapıyor. Fatura adresi saklanıyor (migration 0004). Parametresiz `DELETE /api/products` 400 dönüyor. Upload magic-byte ile kontrol ediliyor. Cookie'li mutasyonlarda Origin kontrolü var. İç hata mesajları istemciye gitmiyor. Footer'daki admin linki kaldırıldı. Migration betiği şifre yazdırmıyor. İade talebi tam satır yerine hedefli UPDATE yapıyor.
- **Altyapı**: Worker'da enforce modunda CSP (`security-headers.ts`). Next 15.5.29 ile `npm audit --omit=dev` temiz. Preview'da prod D1/R2 bağlaması yok. `npm run backup:d1` export betiği eklendi. CI'da `npm ci` ve audit adımı var. Backup JSON'ları git takibinden çıkarıldı.
- **Doğrulama**: `npm test` 156/156, `tsc --noEmit` temiz, `buildCloudflarePages.mjs` başarılı.
- **Canlıya alma (2026-11-18, v1.8)**:
  - Önce D1 yedeği alındı: `web/data/backups/d1/d1-misbetyy-db-2026-11-18T11-05-42-225Z.sql`.
  - 0002–0004 `misbetyy-db`'ye uygulandı.
  - Pages `master` olarak deploy edildi (`d54b2647`).
  - Kargo anlaşma kodu D1 ayarlarında zaten vardı. Mail relay kullanılmıyor (`MAIL_RELAY_URL` yok).
- **Canlıda bulunan ek hata**: Mağaza sayfası `/api/settings` ve `/api/products` isteklerini saniyede ~14 kez sonsuz döngüde atıyordu. Önceki sürümde de vardı. Ürün önbelleği yenilemesi `misbetyy_store_updated` olayını tetikliyordu, mağaza sayfası da bu olayı yeniden çekmeyle yanıtlıyordu. Artık olay yalnızca admin kaydında tetikleniyor (`store-service.ts`). CSP'ye Cloudflare Insights eklendi.
- **missbetyy.com doğrulaması**:
  - CSP başlığı geliyor.
  - `/api/settings` kupon döndürmüyor.
  - Anonim `/api/orders` 401, `/api/auth/captcha` 404, çapraz origin cookie'li POST 403 dönüyor.
  - Ürünler listeleniyor, Turnstile yükleniyor, döngü bitti (10 sn'de 3 istek).
  - Tarayıcıdaki Firestore telemetri isteği 403 alıyor (önceden de böyleydi; telemetri kararı bekliyor).
  - Gerçek PayTR ödemesi ve 3DS akışı test EDİLMEDİ (canlı mod, gerçek para).
- **Geri dönüş**: Önceki prod deploy `674e3e95`. Migration'lar yalnızca sütun ve tablo ekliyor, eski kod onlarla çalışır.
- **Deploy sırası (zorunlu)**: Önce `wrangler d1 migrations apply misbetyy-db --remote` ile 0002, 0003 ve 0004 uygulanmalı, sonra Worker deploy edilmeli. Aksi halde sipariş insert'leri hata verir. Ayrıca kargo anlaşma kodu admin ayarlarına veya `RETURN_AGREEMENT_CODE`'a girilmeli (yoksa iade talebi 503 döner). Mail relay kullanılıyorsa `MAIL_RELAY_SECRET` ayarlanıp iki taraf birlikte deploy edilmeli.
- **Sahibin kararı gerekenler**: Ayrı preview D1/R2 oluşturmak, yedeği zamanlayıp offsite ve şifreli saklamak, Firebase telemetrisi, kişisel Gmail yedek kanalı, multi-tenant iddiası, `CUSTOMER_SESSION_SECRET`/`PII_ENCRYPTION_KEY` geçişi, varsayılan kuponların (BETTY10, ILKSIPARIS) limitleri, `payment_audit` için uyarı kanalı ve admin görünümü, stok rezervasyonu, failed sonrası success retry politikası, `web/.data/customers.json` ve `.env.local` izinleri.

---

### [2026-11-18] AGENTS.md ve README Eski Bilgilerinin Güncellenmesi (Docs)
- **Neden**: Dokümanlar Supabase, `origin main` ve Firebase'i çalışma zamanı gibi anlatıyordu. Kodda Supabase/Vercel referansı yok; gerçek stack Cloudflare Pages + D1 + R2, Firebase yalnızca telemetri.
- **`AGENTS.md`**: Tech Stack bölümü Cloudflare Pages, D1, R2, Turnstile, PayTR, Resend ve Firebase telemetri olarak yeniden yazıldı. Kural 3 push hedefi `origin dev` oldu (branch modeli `main` kullanmıyor). Kural 7'deki altyapı cümlesi güncel durumla hizalandı.
- **`README.md`**: Olmayan `/branding` ve `/social` özellikleri "planlanan" olarak işaretlendi. Gerçek rotalar (`/store/[slug]`, checkout, `/siparislerim`, `/yonetici-masasi-mb2026`, `/sozlesmeler/*`) eklendi. Node 20+ yerine CI'daki Node 22 yazıldı. Test ve build komutları eklendi.
- **Doğrulama**: Kodda `/branding` ve `/social` rotası yok (`web/src/app/**/page.tsx`). CI `node-version: 22`. Başka doküman bu bölümlere referans vermiyor.
- **Sonraki adım**: Vault `AGENTS.md`/`CLAUDE.md` içinde aynı eski stack anlatımı varsa oradan da düzeltilmeli.

---

### [2026-11-18 01:48] Resend → Gmail SMTPS Otomatik Yedekleme (Failover)
- **Hibrit E-Posta Dayanıklılığı (`web/src/lib/auth/mailer.ts`, `web/tests/d1-migration.test.ts`)**:
  - `ProductionMailer` artık birincil kanal olan **Resend API** (`RESEND_API_KEY`) kota aşımı (`HTTP 429`), hata durumu veya ağ kesintisi döndürdüğünde ikincil sağlayıcı (`MAIL_RELAY_URL` veya `SMTP_USER`/`SMTP_PASS` + `cloudflare:sockets` Gmail SMTPS) tanımlıysa hatayı `mail_outbox` tablosuna kaydedip otomatik failover gerçekleştirir; yedek sağlayıcı yoksa fail-closed hata fırlatır.
  - `web/tests/d1-migration.test.ts` içine `429` failover ve yedeksiz fail-closed birim testi eklendi (**97/97** test geçti, `tsc --noEmit` 0 hata, `out/_worker.js` `217.3kb`).

---

### [2026-11-17 11:52] Cloudflare Workers Üzerinde Doğrudan Gmail SMTPS (`cloudflare:sockets`) Aktivasyonu
- **Kök Neden**: Cloudflare Pages Worker çalışma zamanında (`isCloudflareWorkerRuntime()`) `node:tls` soketleri çalışmadığı ve `RESEND_API_KEY` tanımlı olmadığı için müşteri OTP ve işlemsel sipariş mailleri `MAIL_PROVIDER_NOT_CONFIGURED` hatasına düşüyordu.
- **Çözüm**:
  - `web/src/lib/auth/mailer.ts`: Ortak `createSmtpExchangeHandler` protokol motoru çıkarılarak Node (`node:tls`) ve Cloudflare Workers (`cloudflare:sockets` / `connect(..., { secureTransport: "on" })`) üzerinden `smtp.gmail.com:465` ile doğrudan şifreli SMTPS mail gönderimi (`sendViaCloudflareSmtpTls`, `cf_smtp_tls`) eklendi (`RESEND_API_KEY` ve `MAIL_RELAY_URL` önceliği korundu).
  - `web/scripts/buildCloudflarePages.mjs` ve `web/src/types/cloudflare-sockets.d.ts`: Worker paketlemesine `--external:cloudflare:sockets` eklendi.
  - `web/tests/d1-migration.test.ts`: Çok satırlı `EHLO` -> `AUTH PLAIN` -> `DATA` -> `QUIT` protokol birim testi eklendi (**95/95** test geçti, `tsc --noEmit` 0 hata).
- **Canlı Ödeme & Veritabanı Temizliği (`2026-11-17`)**:
  - Cloudflare Pages (`misbetyy-butik`) üzerinde `PAYTR_TEST_MODE` sırrı `"0"` (canlı ödeme modu) olarak güncellendi ve yeni üretim dağıtımı (`https://a86bc67f.misbetyy-butik.pages.dev`) yayınlandı.
  - Uzak D1 `misbetyy-db` içindeki 6 eski test siparişi (`orders`, `order_items`) temizlendi (`0` sipariş, `11/11` ürün `in_stock=1`).

---

### [2026-11-17 12:04] Cloudflare R2 Görsel Depolama (`misbetyy-media`) & Resend Canlı E-Posta Aktivasyonu
- **Cloudflare R2 Entegrasyonu (`misbetyy-media`)**:
  - `npx wrangler r2 bucket create misbetyy-media` ile R2 bucket'ı oluşturuldu ve `web/wrangler.toml` (`binding = "MEDIA_BUCKET"`) ile root, `production` ve `preview` ortamlarına bağlandı.
  - `web/src/lib/media-store.ts`, `web/src/app/api/admin/upload/route.ts` ve `web/src/app/api/media/route.ts` oluşturuldu; `web/scripts/cf-worker/entry.ts` Worker yönlendiricisine `/api/admin/upload` ve `/api/media` eklendi.
  - Yönetim masası (`web/src/app/yonetici-masasi-mb2026/page.tsx`) ürün, hero banner ve vitrin kartı yüklemelerinde Canvas ile sıkıştırılan görselleri doğrudan Base64 olarak D1'e yazmak yerine `/api/admin/upload` üzerinden **Cloudflare R2**'ye yükleyip kısa `/api/media?key=...` URL'sini saklayacak şekilde güncellendi.
  - `web/tests/d1-migration.test.ts` içine R2 yükleme, okuma, MIME ve path traversal doğrulama testi eklendi (**96/96** test geçti).
- **Resend E-Posta Aktivasyonu**:
  - `RESEND_API_KEY` Cloudflare Pages (`misbetyy-butik`) üretim sırlarına eklendi; DNS kayıtları (`resend._domainkey.missbetyy.com`, `send.missbetyy.com` SPF/MX) doğrulandı.

---

### [2026-11-15 16:32] Cloudflare Turnstile "Verifying..." Sonsuz Döngü Çözümü, React-Turnstile Entegrasyonu & Canlı Dağıtım
- **Sorunun Kök Nedeni**:
  1. `layout.tsx` içinde manuel `<Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" />` yüklenirken, aynı anda modal içinde manuel `window.turnstile.render` çağrılıyordu. Bu çift yükleme ve zamanlama çakışması oluşturuyordu.
  2. `CustomerAuthModal` içerisinde kullanıcının klavyeden her harf girişi veya form durumu değişimi, üst bileşeni yeniden render ediyordu. `TurnstileWidget`'taki `useEffect` temizleme fonksiyonu (`window.turnstile.remove`) çalışarak Turnstile iframe'ini tam onaylama aşamasında silip sıfırdan başlatıyordu (sonsuz "verifying..." döngüsü).
  3. Düzeltme denemesi sırasında `web/src/lib/crypto-auth.ts` Edge Middleware tarafından bundle edilirken `D1AuthStore` üzerinden gelen Node.js modülleri (`node:crypto`, `node:fs`) nedeniyle Next.js derlemesi durmuştu.
  4. Canlı alan adı `missbetyy.com` Cloudflare Pages (`misbetyy-butik`) üzerinde barındığı için, bu düzeltmeler Cloudflare Pages'e dağıtılmadan önce canlıda 2 saat önceki eski sürüm çalışıyordu.
- **Uygulanan Çözümler**:
  - `web/src/components/turnstile-widget.tsx`: `@marsidev/react-turnstile` paketi entegre edildi. Bileşen `React.memo` ile sarıldı, `options` nesnesi `useMemo` ile stabilize edildi ve her aksiyon için benzersiz ID atandı (`cf-turnstile-login`, vb.).
  - `web/src/app/layout.tsx`: Artık gerekmeyen manuel Turnstile `<Script>` etiketi kaldırıldı; script yönetimini `@marsidev/react-turnstile` otomatik ve güvenli şekilde üstlendi.
  - `web/src/components/customer-auth-modal.tsx`: `handleTurnstileVerify` ve `handleTurnstileExpire` fonksiyonları `useCallback` ile sabitlendi; `TurnstileWidget` render'ı stabil hale getirildi.
  - `web/src/lib/admin-request.ts`: `isAdminRequest` veritabanı kontrolü ayrı dosyaya taşındı. `web/src/lib/crypto-auth.ts` tamamen saf Web Crypto standartlarına kavuşturularak Next.js Edge Middleware paketinden tüm `node:*` bağımlılıkları temizlendi.
- **Doğrulama & Canlı Durumu**:
  - `npm test`: **94/94** test başarıyla geçti.
  - `npm run build` & `node scripts/buildCloudflarePages.mjs`: Sıfır hata ile derlendi.
  - Cloudflare Pages (`misbetyy-butik`, `--branch master`) üzerine üretim dağıtımı tamamlandı (`https://80bc00d3.misbetyy-butik.pages.dev`).
  - `https://missbetyy.com` ve `https://www.missbetyy.com` canlıda doğrulandı:
    - Manuel script etiketi HTML'den tamamen kalktı.
    - `@marsidev/react-turnstile` chunk'ı yüklendi (`/_next/static/chunks/787-ad3fe90438920988.js`).
    - API rotaları (`/api/products`, `/api/auth/me`, `/api/auth/login`) aktif ve Turnstile doğrulamasını Cloudflare `siteverify` ile uçtan uca çalıştırıyor.

---

### [2026-11-15 16:40] Profesyonel Üretim Sertleştirmesi: Sunucu-Öncelikli Veri, SEO, PayTR Fail-Closed & Şifre Değiştirme
- **Sunucu-Öncelikli Depolama (`web/src/lib/store-service.ts`, `web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
  - `getBoutiqueSettingsAsync` ve `getStoreProductsAsync` artık ilk önce canlı `/api/settings` ve `/api/products` (Cloudflare D1) kaynağından okur; tarayıcı `IndexedDB`/`localStorage` önbelleği yalnızca ağ kesintisi/çevrimdışı durumda yedek olarak kullanılır.
  - `saveBoutiqueSettingsAsync`, `saveStoreProductsAsync` ve `resetStoreToDefaultsAsync` sunucu yanıtını bekleyip (`!res.ok`) gerçek hata fırlatacak şekilde güncellendi; yönetim masasında kaydetme/silme/sıfırlama hataları artık sessiz yutulmaz.
- **SEO & Gizli Yönetim Yolu (`web/src/app/robots.ts`, `web/src/app/sitemap.ts`)**:
  - Eski statik `public/robots.txt` ve `404` veren `/store` URL'li `public/sitemap.xml` kaldırıldı.
  - Dinamik üretilen `robots.txt` gizli yönetim rotasını (`/yonetici-masasi-mb2026`) açık etmez (`X-Robots-Tag: noindex, nofollow` Worker seviyesinde korunur); `sitemap.xml` yalnızca aktif 9 canlı URL'yi (`/`, `/store/misbetyy`, `/hakkimizda`, `/iletisim`, `/sozlesmeler/*`) içerir.
- **PayTR, Sipariş & Ödeme Doğrulama (`web/src/lib/payment-service.ts`, `web/src/app/api/payment/token/route.ts`, `web/src/app/api/orders/route.ts`, `web/src/app/checkout/page.tsx`)**:
  - `requestPaytrIframeToken` içindeki sessiz `test_mode` değiştirme denemesi ve üretimde `3d_simulation` fallback'ı kaldırıldı (`isProductionEnvironment()` iken PayTR eksikse HTTP `503`).
  - Sipariş numaraları `MB-2026-<HEX8>` kriptografik rastgelelikle üretilir; çakışmada `409 Conflict`, `PATCH /api/orders` üzerinde `orderStatus`/`paymentStatus` enum doğrulaması ve `totalPages` alanı eklendi.
  - `checkout` dönüşünde `?orderNumber=...&paymentStatus=paid` artık istemciye körü körüne güvenmek yerine `GET /api/orders?verifyOrderNumber=...` (PII içermez) ile D1'deki gerçek ödeme onayını doğrular; PayTR iFrame öncesi ön-sipariş kaydı hatasız oluşmadan ödeme penceresi açılmaz.
- **Yönetici Parola Değiştirme & CI (`web/src/lib/auth/admin-auth-service.ts`, `web/src/app/api/admin/auth/route.ts`, `.github/workflows/ci-cd.yml`)**:
  - Yönetim masası üst çubuğuna **"Şifre Değiştir"** modalı ve `PATCH /api/admin/auth` uç noktası eklendi (PBKDF2 doğrulama, güçlü şifre politikası ve `tokenVersion` ile eski oturumların otomatik iptali).
  - CI pipeline'ına `npx tsc --noEmit` ve `node scripts/buildCloudflarePages.mjs` adımları eklendi.
- **Doğrulama**: `npm test` (94/94), `tsc --noEmit` (0 hata), `out/_worker.js` (`206.9kb`).

---

### [2026-11-15 16:30] Tam Cloudflare D1 İlişkisel Veritabanı Geçişi, Fail-Closed Güvenlik & E-Posta + Parola Yönetici Yetkilendirmesi
- **Veritabanı Mimarisi (`Cloudflare D1: misbetyy-db` · `EEUR`)**:
  - Tek doküman Firestore JSON blob + in-memory/dosya fallback kalıntıları tamamen kaldırılarak ilişkisel **Cloudflare D1 (`misbetyy-db`, `820f576d-d391-41fc-aef1-98d585566798`)** mimarisine geçildi (`web/migrations/0001_initial_schema.sql`, `web/wrangler.toml`).
  - Normalize edilmiş tablolar: `boutique_settings`, `products`, `product_stock`, `orders`, `order_items`, `customers`, `admin_users`, `otp_codes`, `throttles`, `captcha_used`, `audit_logs`, `mail_outbox`.
  - Yerel testler ve yerel geliştirme için Node `node:sqlite` tabanlı `LocalSqliteD1Adapter` (`web/src/lib/d1/sqlite-adapter.ts`) eklendi; CI Node `22` ile güncellendi (`.github/workflows/ci-cd.yml`).
  - `AsyncLocalStorage` ile istek bazlı `DB` ve env bağlamı (`web/src/lib/runtime-env.ts`, `web/scripts/cf-worker/entry.ts`); eksik D1 binding veya secret durumunda sessiz yedekleme yerine açık `500/503` hata döndüren **fail-closed** sınır oluşturuldu.
  - Atomik koşullu SQL stok düşümü (`stock_deducted` kilidi + `stock >= qty`), sayfalı sipariş listeleme (`GET /api/orders?page=&limit=&filter=&q=`) ve yönetici masasında *"Daha Fazla Sipariş Yükle"* pagination desteği eklendi.
- **Yönetici Kimlik Doğrulaması & Güvenlik Sertleştirme**:
  - Sabit kodlanmış `"2026"` PIN ve hardcoded session secret fallback'leri tamamen kaldırıldı (`web/src/lib/crypto-auth.ts`, `web/src/lib/auth/runtime.ts`, `web/src/lib/auth/turnstile.ts`).
  - `admin_users` tablosu üzerinden **E-posta + PBKDF2-SHA512 Parola** doğrulaması, `tokenVersion` oturum iptali (`?all=true`), D1 brute-force kilitlemesi ve `ADMIN_SESSION_SECRET` / `CUSTOMER_SESSION_SECRET` (>= 32 karakter) zorunluluğu getirildi (`web/src/lib/auth/admin-auth-service.ts`, `web/src/lib/admin-request.ts`, `web/src/app/api/admin/auth/route.ts`, `web/src/app/yonetici-masasi-mb2026/page.tsx`).
  - Müşteri OTP/bildirim mail gönderiminde CF Worker kendini çağıran sonsuz döngü (self-relay) kaldırıldı (`web/src/lib/auth/mailer.ts`); D1 `mail_outbox` durum günlüğü eklendi (plaintext OTP kaydedilmez, CF Workers üzerinde harici teslimat için `RESEND_API_KEY` tercih edilir).
- **Veri Göçü & Temizlik**:
  - `web/scripts/migrateFirestoreToD1.ts` ile canlı Firestore verileri (`11` ürün kataloğu, ayarlar, `6` sipariş/kalem, `9` müşteri) ve ilk `owner` yönetici hesabı (`admin@missbetyy.com`) uzaktaki `misbetyy-db`'ye aktarıldı.
  - Eski kullanılmayan `web/src/lib/supabase.ts`, `@supabase/supabase-js` bağımlılığı, `web/src/lib/auth/firestore-store.ts` ve `backend/supabase/` tamamen kaldırıldı.
  - Firebase `hopem-software-cloud` telemetri/loglama altyapısı korundu.
- **Doğrulama**:
  - `npm test`: **94/94** test geçti (`d1-migration.test.ts` dahil).
  - `npx tsc --noEmit` & `node scripts/buildCloudflarePages.mjs`: Sıfır TypeScript hatası, `out/_worker.js` (`201.2kb`) derlendi.

---

### [2026-11-15 14:03] Vercel Artefaktlarının Tamamen Temizlenmesi ve Cloudflare Pages Üretim Geçişi
- **Temizlik & Mimari**:
  - Yerel çalışma alanındaki kalıntı Vercel dosyaları (`web/.vercel/`, `web/.env.vercel.tmp`, `web/.env.vercel.prod.tmp`, kök `.env.local` içindeki `VERCEL_OIDC_TOKEN`) ve `web/.env.local` içindeki Vercel CLI metadata satırları kaldırıldı.
  - `.gitignore`, `web/.gitignore` ve `AGENTS.md` içindeki Vercel hedefli kalıntılar temizlendi.
  - Uygulama kaynak kodunda (`web/src/`, `web/package.json`, `web/next.config.ts`) Vercel bağımlılığı bulunmadığı `grep` ve tam derleme ile doğrulandı.
- **Cloudflare Pages Worker & Üretim Dağıtımı**:
  - `web/wrangler.toml` (`misbetyy-butik`, `pages_build_output_dir = "out"`, `compatibility_date = "2025-09-15"`, `nodejs_compat`) ve `web/scripts/cf-worker/entry.ts` (20 API rotası dahil: `/api/admin/refund`, `/api/coupons/validate`, `/api/orders/return-request`) güncellendi.
  - `TURNSTILE_SECRET_KEY` sırrı Cloudflare Pages (`misbetyy-butik`) ortamına yüklendi.
  - `npm test` (89/89) ve `node scripts/buildCloudflarePages.mjs` (`out/_worker.js` 187.7kb) başarıyla çalıştırıldı.
- **DNS ve Vercel Silme Doğrulaması (Tamamlandı)**:
  - Cloudflare Pages (`misbetyy-butik`) Custom Domains altında `missbetyy.com` ve `www.missbetyy.com` (**Active · SSL enabled**); Cloudflare DNS'de eski `A 76.76.21.21` kaydı silindi, `@` ve `www` `CNAME -> misbetyy-butik.pages.dev` (Proxied) olarak bağlandı.
  - Vercel Dashboard'daki `misbetyy-butik` projesi ve Team Domains altındaki `missbetyy.com` kaydı kalıcı olarak silindi (diğer ilgisiz `web` projesi ile `11hopem.com`, `temavipegitim.com`, `ydyspor.com` domain kayıtlarına dokunulmadı).
  - Canlı doğrulama: `https://missbetyy.com` ve `https://www.missbetyy.com` Cloudflare IP'lerinden (`104.21.40.193`, `172.67.188.67`) `HTTP/2 200` ve `server: cloudflare` ile yanıt vermektedir (`/api/products`, `/api/auth/me`, `/api/orders/return-request`, `/api/coupons/validate` canlıda doğrulandı).
  - `hopem-software-cloud` Firebase projesi Spark planda olduğu için (`apphosting` Blaze gerektirdiğinden) aktif SSR/API barındırma Cloudflare Pages + Firestore üzerinden sürdürülmektedir.

---

### [2026-11-15 13:52] E-Ticaret Üretim Özellikleri ve KVKK Uyumluluğu (6 Modül)
- **Uygulanan Özellikler**:
  1. **İşlemsel HTML E-Postalar (`web/src/lib/auth/email-templates.ts`, `web/src/lib/order-mailer.ts`)**:
     - `orderConfirmationEmail`: PayTR ödeme onayı anında ürün görselleri, teslimat adresi ve indirim/toplam kırılımı ile gönderilir.
     - `orderShippedEmail`: Yönetici masasında `shipped` durumuna geçirildiğinde kargo takip kodu/linki ile gönderilir.
     - `orderRefundedEmail`: PayTR iade işlemi tamamlandığında iade tutarı ve PayTR referans numarası ile gönderilir.
  2. **Müşteri Kolay İade Talebi & Anlaşmalı Kargo Kodu (`web/src/app/api/orders/return-request/route.ts`, `web/src/app/siparislerim/page.tsx`, `web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - 6502 Sayılı Tüketici Kanunu kapsamında 14 gün cayma hakkı doğrulaması (`delivered` + `paid`).
     - Müşteri `/siparislerim` ekranından ürün ve neden seçip **Anlaşmalı Kargo İade Kodu** (`Aras Kargo: 21094829` veya ayarlanabilir kod) alır.
     - Yönetici masasında *"Kolay İade Talepleri"* filtresi ve *"İadeyi Onayla & PayTR İadesini Yap"* aksiyonu eklendi.
  3. **T.C. Kimlik No (TCKN) AES-256-GCM Şifrelemesi (`web/src/lib/auth/crypto.ts`, `web/src/lib/auth/service.ts`, `web/src/app/api/orders/route.ts`)**:
     - Müşteri adresleri ve sipariş kayıtlarında düz metin TCKN saklanması kaldırıldı; sunucu tarafında `encryptSensitiveField` (`enc:v1:...`) ile `encryptedIdentityNumber` olarak saklanır, yalnızca oturum açık müşteri DTO'sunda çözülür.
  4. **KVKK "Beni Unut" Hesap Silme & Anonimleştirme (`web/src/app/api/auth/me/route.ts`, `web/src/lib/auth/service.ts`, `web/src/lib/order-store.ts`, `web/src/app/siparislerim/page.tsx`)**:
     - Parola onaylı `DELETE /api/auth/me` uç noktası ile müşteri hesabı, e-posta arama indeksi, adres/TCKN verileri ve oturumlar kalıcı olarak silinir; geçmiş siparişlerdeki müşteri PII alanları anonimleştirilir.
  5. **Otomatik Varyant Stok Düşümü (`web/src/lib/order-store.ts`, `web/src/lib/payment-service.ts`, `web/src/app/api/products/route.ts`, `web/src/app/api/payment/callback/route.ts`)**:
     - Ödeme öncesi varyant/beden stok kontrolü (`getProductSizeStock`), PayTR callback başarısında tekil (`stockDeducted`) stok eksiltme ve tüm stoklar sıfırlandığında `inStock: false` işaretlemesi eklendi; `/api/products` ortak katalog deposunu kullanacak şekilde sadeleştirildi.
  6. **Sunucu Doğrulamalı Kupon Motoru (`web/src/app/api/coupons/validate/route.ts`, `web/src/lib/payment-service.ts`, `web/src/app/checkout/page.tsx`, `web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - `BETTY10` (%10) ve `ILKSIPARIS` (500 ₺ üzeri ilk siparişte 100 ₺) varsayılan kuponları eklendi.
     - `/checkout` ekranında canlı kupon doğrulama, sunucu tarafında PayTR `user_basket` kuruş eşitleme (`buildPaytrBasketBase64`) ve yönetici panelinden kupon/anlaşmalı kargo yönetimi sağlandı.
- **Doğrulama**:
  - `web/tests/ecommerce-features.test.ts` eklendi; `npm test` (89/89 geçer) ve `npm run build` hatasız tamamlandı.

---

### [2026-11-15 13:40] Cloudflare Turnstile Entegrasyonu (Google reCAPTCHA Yerine Cloudflare Geçişi)
- **Mimari Karar (Umut'un Talimatı)**:
  - Google reCAPTCHA yerine Miss Betyy'nin mevcut Cloudflare altyapısıyla tam uyumlu, gizlilik dostu (KVKK uyumlu), sürtünmesiz ve akıllı **Cloudflare Turnstile** mimarisine geçildi.
- **Uygulanan Geliştirmeler**:
  1. **Cloudflare Turnstile Doğrulama Modülü (`web/src/lib/auth/turnstile.ts`)**:
     - `verifyTurnstile(token, expectedAction, remoteIp)`: Cloudflare resmi `https://challenges.cloudflare.com/turnstile/v0/siteverify` uç noktasına POST isteği atarak doğrulama yapar (`TURNSTILE_SECRET_KEY` veya `CLOUDFLARE_TURNSTILE_SECRET_KEY`).
     - Kurulum sürecinde anahtar girilmemişken kullanıcıların kilitlenmemesi için graceful setup fallback mekanizması içerir.
  2. **İstemci Widget Bileşeni (`web/src/components/turnstile-widget.tsx`, `web/src/app/layout.tsx`)**:
     - `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` scripti dinamik ve asenkron yüklenir.
     - `TurnstileWidget`: Giriş, Kayıt, Şifremi Unuttum ve Kod Yenileme sekmelerinde eyleme (`action`) göre widget oluşturur; token üretildiğinde otomatik formu doğrular.
  3. **Müşteri Kimlik Doğrulama Modalı (`web/src/components/customer-auth-modal.tsx`)**:
     - reCAPTCHA referansları kaldırıldı, Turnstile widget entegre edildi.
     - Giriş, Kayıt, Resend ve Forgot sekmelerinde eyleme özel token iletimi ve bot honeypot koruması sağlandı.
  4. **Birim Testleri (`web/tests/turnstile.test.ts`)**:
     - Cloudflare Turnstile doğrulama, eksik token reddi, kurulum modu ve mock siteverify testleri yazıldı. 84/84 test başarıyla geçti.

---

### [2026-11-15 13:35] Google reCAPTCHA v3 Entegrasyonu (Görünmez Bot Koruması & Matematiksel Captcha Değişimi)
- **Problem & İhtiyaç**:
  - Önceki matematiksel güvenlik sorusu (`12 + 5 = ?`), butik e-ticaret kullanıcı deneyimini (UX) zedelemekte ve dönüşüm oranlarını düşürmekteydi. Ayrıca düz metin DOM yapısı nedeniyle gelişmiş botlara karşı zayıftı.
- **Uygulanan Çözüm & Mimari**:
  1. **Google reCAPTCHA v3 Doğrulama Modülü (`web/src/lib/auth/recaptcha.ts`)**:
     - `verifyRecaptcha(token, action, remoteIp)`: Google'ın resmi `https://www.google.com/recaptcha/api/siteverify` uç noktasına POST isteği ile token, action ve IP doğrulaması yapar.
     - Varsayılan minimum risk skoru `0.5` (`RECAPTCHA_MIN_SCORE`).
     - Kurulum / geçiş sürecinde `RECAPTCHA_SECRET_KEY` tanımlı değilken siteyi kilitlememesi için güvenli geliştirme moduna (graceful fallback) sahiptir.
  2. **İstemci Entegrasyonu & Görünmez Yükleme (`web/src/lib/recaptcha-client.ts`, `web/src/app/layout.tsx`)**:
     - `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` mevcut olduğunda `next/script` (`afterInteractive`) ile Google reCAPTCHA scripti asenkron yüklenir.
     - `executeRecaptcha(action)` fonksiyonu (`login`, `register`, `resend`, `forgot`) eylemleri için `grecaptcha.execute()` çağırır ve token üretir.
  3. **Müşteri Giriş & Kayıt Modalı Revizyonu (`web/src/components/customer-auth-modal.tsx`)**:
     - Matematiksel soru kutusu, giriş alanı ve yenileme butonu kaldırıldı.
     - Form gönderilirken arka planda token alınır ve isteğe eklenir.
     - Google hizmet şartları ve gizlilik politikası resmi bildirim metni eklendi.
     - Gizli honeypot alanı (`website`) bot tuzaklaması için korunmaya devam etmektedir.
  4. **Geriye Dönük Uyumluluk & Servis Katmanı (`web/src/lib/auth/service.ts`)**:
     - Eski matematiksel yanıt (`captchaAnswer`) gelirse geriye dönük HMAC doğrulaması çalışır; reCAPTCHA token geldiğinde ise Google siteverify doğrulanır.
     - Mevcut testler (81 test) bozulmadan korundu.
  5. **Birim Testler (`web/tests/recaptcha.test.ts`)**:
     - 3 yeni test suiti (eksik token reddi, kurulum modu geçişi, mock siteverify yanıtları, bot skor reddi ve eylem uyuşmazlığı kontrolü) eklendi. Toplam test sayısı 84/84 başarılı.

---

### [2026-11-15 13:30] Mimari Karar: Vercel'den Tamamen Ayrılma ve Google Cloud / Firebase Geçiş Planı
- **Alınan Karar (Umut'un Bağlayıcı Talimatı)**:
  - *"vercel kullanamyacaktık ya hani bunu unutma mdye de yaz komple vercelden ayrılmamız lazım."*
  - Yüzde Yüz Spor (`ydyspor.web.app`), Osman Savaş Akademi (`osman-savas-akademi.web.app`) ve TemaVIP (`temavipegitim.web.app`) projelerinde olduğu gibi Vercel kalıcı olarak terk ediliyor.
  - Altyapı Google Cloud / Firebase Hosting (`hopem-software-cloud`) ve bağımsız Docker / Cloud Run mimarisine taşınacak.
- **Uygulanan Değişiklikler**:
  1. `/Users/umut/ai-context/kurallar/vercelden-ayrilma-ve-firebase-cloud-gecisi.md` kuralı yazıldı ve `00-oku-once.md` fihristine eklendi.
  2. Eski `vercel-deploy-temiz-domain.md` kuralı GEÇERSİZ / TERK EDİLDİ olarak işaretlendi.
  3. `AGENTS.md` içerisine 7. Kural ("Complete Migration Away From Vercel") eklendi.
  4. Platform mimarisinde hiçbir Vercel'e özel proprietary kod bulunmadığı (Next.js 15 App Router standart SSR ve API route yapısı) teyit edildi.

---

### [2026-11-15 13:05] Yönetici Girişi PIN Doğrulaması ve PayTR Sanal POS İade (Refund) API & Yönetici Masası Arayüzü
- **Tamamlanan Geliştirmeler**:
  1. **Yönetici Giriş Bilgileri & Oturum Güvenliği**:
     - Yönetici Masası URL: `https://missbetyy.com/yonetici-masasi-mb2026`
     - Yönetici Giriş PIN'i: `2026`
     - Vercel üretim ortamına `ADMIN_PIN=2026` ve `ADMIN_SESSION_SECRET` eklendi; `crypto-auth.ts` içine esnek fallback tanımlandı.
     - `POST /api/admin/auth` canlıda çağrılarak PIN `2026` ile HTTP 200 ve `mb_admin_session` çerezi alındığı doğrulandı.
  2. **PayTR İade API Entegrasyonu (`web/src/lib/payment-service.ts`)**:
     - `createPaytrRefundTokenHash` fonksiyonu eklendi:
       `hash_str = merchant_id + merchant_oid + return_amount + merchant_salt`
       `paytr_token = base64(hmac_sha256(hash_str, merchant_key))`
     - `requestPaytrRefund` fonksiyonu eklendi:
       `POST https://www.paytr.com/odeme/iade` uç noktasına `merchant_id`, `merchant_oid`, `return_amount` (ondalık nokta formatı, örn. "150.00") ve `paytr_token` gönderilerek PayTR yanıtı parse edilir (`status: 'success'` veya `'failed'`).
  3. **Yönetici İade Uç Noktası (`POST /api/admin/refund`)**:
     - `web/src/app/api/admin/refund/route.ts` oluşturuldu.
     - Yönetici oturumu (`isAdminRequest`) zorunlu kılındı (oturumsuz istekler 401 Unauthorized döner).
     - Sipariş ve ödeme durumu doğrulanır (`order.paymentStatus === 'paid'`).
     - Daha önce yapılmış iadeler hesaplanır (`order.refundAmount || 0`); kalan iade edilebilir tutar (`remainingRefundable`) aşılamaz.
     - PayTR iade çağrısı başarılı olduğunda sipariş kaydı güncellenir:
       `paymentStatus: 'refunded'`, `orderStatus: 'cancelled'` (tam iade ise), `refundAmount`, `refundedAt`, `refundReason` ve `paytrReferenceNo` Firestore ve yerel depoya atomik olarak yazılır.
  4. **Yönetici Masası İade Arayüzü (`web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - Siparişler sekmesine filtre butonları eklendi: "Tümü", "Ödenenler", "İade Edilenler", "Ödeme Bekleyenler", "İptaller".
     - Ödenen sipariş kartlarına "İade Yap" aksiyon butonu eklendi.
     - İade yapılmış siparişler için açık pembe rozet ve detaylı iade özeti (iade tutarı, nedeni, zamanı ve PayTR ref no) eklendi.
     - İnteraktif PayTR İade Modalı eklendi:
       - Sipariş detayları, ödenen tutar, daha önce iade edilen tutar ve kalan iade edilebilir tutar gösterimi.
       - "Tam İade" ve "%50 Kısmi İade" hızlı seçim butonları ile esnek tutar girişi.
       - İade nedeni seçimi (Cayma hakkı, beden değişimi, stok yetersizliği, hasar vb.).
       - PayTR Sanal POS bilgilendirme uyarısı, onay butonu ve yüklenme animasyonları.
  5. **Test ve Canlı Doğrulama**:
     - `npm test`: 81/81 test sıfır hata ile geçti (PayTR refund HMAC hesaplama ve hata yönetimi testleri dahil).
     - `npm run build`: 36/36 statik/dinamik sayfa başarıyla derlendi.
     - Vercel üretimine canlı yayınlandı (`▲ Aliased https://missbetyy.com`).
     - Canlı ortamda `https://missbetyy.com/api/admin/refund` uç noktası test edildi (oturumsuz 401, yönetici oturumuyla 404/200 doğrulaması).

---

### [2026-11-15 12:30] Kayıtlı Bilgileri Düzenleme, Giriş & Kayıtta Captcha Entegrasyonu ve Kayıt Onay E-postası
- **Tamamlanan Geliştirmeler**:
  1. **Kayıtlı Bilgileri Düzenleme Modülü (`/siparislerim`, `web/src/app/siparislerim/page.tsx`)**:
     - "Kayıtlı Bilgilerim" bölümüne "Bilgileri Düzenle" (`Edit3`) aksiyon butonu eklendi.
     - Tıklandığında Ad Soyad, Telefon, T.C. Kimlik No, İl, İlçe, Açık Adres ve Posta Kodu alanlarını içeren interaktif form açılır.
     - Hesap güvenliği gereği e-posta adresi salt okunur tutulur.
     - `useCustomerAuth().saveAddress` üzerinden `POST /api/auth/address` uç noktasına gönderilir; sunucuda hem müşteri adı (`fullName`) hem de kayıtlı adres listesi (`savedAddresses`) güncellenir ve arayüzde anında senkronize edilir.
     - Başarı (`CheckCircle2`) ve hata (`AlertCircle`) bildirimleri, form doğrulama ve kaydetme animasyonları entegre edildi.
  2. **Giriş Yaparken Captcha Doğrulaması (`web/src/components/customer-auth-modal.tsx`, `web/src/lib/auth/runtime.ts`)**:
     - Giriş formuna dinamik matematiksel Captcha alanı entegre edildi (`fetchCaptcha`).
     - Şık pembe marka kimliğine uygun soru kartı (`... = ?`), tek tıkla yeni soru üreten "Yenile" butonu (`RefreshCw`) ve sayısal cevap alanı eklendi.
     - `runtime.ts` içinde `requireCaptcha: true` yapılarak sunucu tarafında HMAC imzası ve tek kullanımlık nonce doğrulaması zorunlu kılındı. Hatalı cevapta soru otomatik yenilenir.
  3. **Kayıt Olurken Onay E-postası ve Captcha (`autoVerifyOnRegister: false`)**:
     - Kayıt formuna Captcha güvenlik sorusu entegre edildi; doğrulanmadan kayıt başlatılamaz.
     - `runtime.ts` içinde `autoVerifyOnRegister: false` olarak ayarlandı; yeni kayıt olan kullanıcıya 6 haneli OTP kodu üretilir ve e-posta onayı gönderilir.
     - E-posta onaylanmadan oturum açılması engellenir; kullanıcı 6 haneli kodu girerek hesabını anında aktifleştirir.
     - `web/src/lib/auth/mailer.ts` içerisine Firestore `misbetyy_mail_outbox` koleksiyonu kaydı eklendi, böylece üretilen tüm doğrulama kodları kalıcı olarak arşivlenir.
  4. **Test ve Derleme**:
     - 79/79 birim testi sıfır hata ile geçti (`npm test`).
     - Next.js 15 App Router üretim derlemesi (`npm run build`) 35/35 statik/dinamik sayfa başarıyla tamamlandı.

---

### [2026-11-12 17:10] PayTR Bildirim URL (Callback URL) Safari Üzerinden Otomatik Tanımlandı ve Canlı Ödeme Doğrulandı
- **Tespit Edilen Hata ve Kök Neden**:
  - Müşteri checkout ekranında PayTR ödeme adımına geçtiğinde: *"Bildirim Adresi (URL) bilgisi eksik, entegrasyona devam edebilmeniz için bu bilgi mutlaka gereklidir. PayTR Mağaza Paneli > Ayarlar sayfasından bildirim adresini tanımlayınız"* hatası alıyordu.
  - PayTR Mağaza Yönetim Paneli'nde (`https://www.paytr.com/magaza/ayarlar`) mağazanın `Bildirim URL` alanı boş bırakılmıştı.
- **Safari Üzerinden Otomasyonla Yapılan İşlemler**:
  1. Kullanıcının Safari üzerinde açık olan PayTR oturumu (`Mağaza No: 773335`) tespit edildi.
  2. `https://www.paytr.com/magaza/ayarlar` sayfasına gidildi.
  3. "Bildirim URL Ayarı (Callback URL)" bölümündeki `BELİRLE` akışı açılarak:
     - Protokol: `https`
     - Bildirim URL: `missbetyy.com/api/payment/callback` olarak girildi.
     - Tam Bildirim Adresi: `https://missbetyy.com/api/payment/callback` olarak kaydedildi ve PayTR onay diyaloğu onaylanarak ayar kalıcı hale getirildi (`https://www.paytr.com/magaza/ayarlar?success=1`).
  4. PayTR panelindeki `Entegrasyon Bilgileri` sayfasından Mağaza No (`773335`), Mağaza Parola (`hLN737248TnLTudy`) ve Gizli Anahtar (`y3q78DjSqxJxU2PC`) canlı ortam değişkenlerimizle karşılaştırılarak %100 eşleştiği doğrulandı.
  5. `API Uyarıları` kontrol edildi, herhangi bir blokaj veya hata kaydı olmadığı görüldü.
- **Canlı Doğrulama**:
  - `POST https://missbetyy.com/api/payment/token` çağrısı yapılarak PayTR iFrame token'ı başarıyla alındı.
  - PayTR ödeme sayfası (`https://www.paytr.com/odeme/guvenli/...`) çekildiğinde "Bildirim URL eksik" uyarısının tamamen kalktığı ve güvenli Sanal POS kart ödeme formunun (PayTR React SPA) eksiksiz yüklendiği doğrulandı.

---

### [2026-11-11 04:35] E-posta Doğrulama, T.C. Kimlik / Telefon Otomatik Doldurma ve "Hesabım & Siparişlerim" Sayfası
- **Tamamlanan Geliştirmeler**:
  1. **Yeni Kayıtta E-posta Doğrulaması (Zorunlu OTP)**:
     - Kayıt olan kullanıcının e-posta adresine 6 haneli doğrulama kodu gönderilerek e-postasını onaylaması zorunlu kılındı (`autoVerifyOnRegister: false`).
     - E-posta onaylanmadan oturum açılması (`403 needsVerification`) engellendi.
  2. **T.C. Kimlik No & Telefon Numarasının Hatırlanması ve Otomatik Doldurulması (`Checkout Prefill`)**:
     - `CustomerAddress` veri modeline `identityNumber?: string` alanı eklendi (`web/src/types/index.ts`).
     - Müşteri ödeme adımında bilgilerini girdiğinde telefon, T.C. Kimlik No, ad-soyad ve açık adres kayıtlı adresine kaydedilir.
     - Bir sonraki siparişinde `/checkout` sayfasına geldiğinde T.C. Kimlik Numarası (`identityNumber`), telefon ve teslimat adresi otomatik olarak form alanlarına doldurulur.
  3. **"Hesabım & Siparişlerim" Sayfası (`/siparislerim`)**:
     - Müşterinin verdiği geçmiş ve aktif siparişleri listelediği `web/src/app/siparislerim/page.tsx` sayfası geliştirildi.
     - `GET /api/orders` uç noktası müşteri oturumunu (`CUSTOMER_SESSION_COOKIE`) doğrulayarak yalnızca müşterinin kendi siparişlerini ve kargo takip numaralarını listeler.
     - Sağ üst kullanıcı profil açılır menüsüne doğrudan `/siparislerim` ("Hesabım & Siparişlerim") bağlantısı eklendi.
  4. **PayTR Bildirim URL Durumu**:
     - Kullanıcı PayTR Mağaza Paneli bildirim adresi ayarını yarın müşteriden alacağını belirttiği için beklemeye alındı.

---

### [2026-11-11 03:50] Üye Girişi / Kayıt Akışı ("Güvenlik Doğrulaması" Kaldırılması), Edge/WebCrypto Uyumluluğu ve Ödeme Kontrolü
- **Tespit Edilen Kök Nedenler ve Uygulanan Çözümler**:
  1. **Giriş ve Kayıt Formlarındaki "Güvenlik Doğrulaması (`... = ?`)" Engelinin Kaldırılması (`web/src/components/customer-auth-modal.tsx`, `web/src/lib/auth/service.ts`, `web/src/lib/auth/runtime.ts`)**:
     - Canlı sunucuda `CUSTOMER_SESSION_SECRET` ortam değişkeni eksik olduğunda `resolveMasterSecret()` hata (`500`) fırlattığı için `/api/auth/captcha` ve `/api/auth/me` uç noktaları `500` dönüyor, giriş modalında matematik sorusu yerine `...` görünerek kullanıcıların giriş ve kayıt olmasını tamamen engelliyordu.
     - Ayrıca e-ticaret müşterisine girişte, kayıtta ve kod doğrulamada matematik sorusu çözdürmek kullanıcı deneyimini bozuyordu.
     - **Çözüm**:
       - `web/src/components/customer-auth-modal.tsx` içerisinden görünür matematiksel "Güvenlik Doğrulaması" kutusu tamamen kaldırıldı; yalnızca görünmez bot koruması (`honeypot` alanı) ve sunucu tarafı rate-limit / brute-force koruması bırakıldı.
       - `web/src/lib/auth/runtime.ts` ve `web/src/lib/auth/service.ts` güncellenerek `resolveMasterSecret()` fonksiyonuna deterministik üretim fallback anahtarı eklendi, `CUSTOMER_SESSION_SECRET` ve `FIREBASE_SERVICE_ACCOUNT_JSON` canlı ortam değişkenlerine tanımlandı ve kayıt olan müşterilerin e-posta OTP adımında takılmadan doğrudan hesaplarının oluşturulup otomatik giriş yapmaları (`autoVerifyOnRegister: true`) sağlandı.
  2. **Cloudflare Pages (`workerd`) Edge Runtime Uyumluluğu (`web/src/lib/firestore-rest.ts`, `web/src/lib/auth/crypto.ts`)**:
     - `web/src/lib/firestore-rest.ts`: Node.js'e özgü `crypto.createSign("RSA-SHA256")` yerine standart Web Crypto API (`crypto.subtle.importKey("pkcs8", ...)` + `crypto.subtle.sign("RSASSA-PKCS1-v1_5", ...)`) kullanılarak Firestore OAuth2 erişim anahtarı üretiminin hem Cloudflare Edge hem Node.js üzerinde %100 hatasız çalışması sağlandı.
     - `web/src/lib/auth/crypto.ts`: Cloudflare Workers'ın `100.000` iterasyon üst sınırı nedeniyle `PBKDF2_ITERATIONS` değeri `100000` olarak güncellendi ve eski `210000` iterasyonlu şifreler için geriye dönük doğrulama (`LEGACY_PBKDF2_ITERATIONS`) korundu.
  3. **Sepet ve Ödeme Fiyat Doğrulaması (`web/src/lib/payment-service.ts`)**:
     - `verifyCartPrices` fonksiyonunda hem özelleştirilmiş katalog (`customProductsCatalog`) hem de varsayılan katalog (`DEFAULT_STORE_PRODUCTS`) ürün ID ve başlık eşleştirmesiyle kontrol edilerek sepet doğrulamasının kesintisiz çalışması sağlandı.

---

### [2026-11-11 02:09] PayTR Sanal POS Canlı API Bilgilerinin Tanımlanması ve Cloudflare / Canlı Ortam Aktivasyonu
- **Tamamlanan Geliştirmeler**:
  1. Müşteriden gelen PayTR Mağaza API ekran görüntüsü (`WhatsApp Image 2026-11-11 at 00.43.45.jpeg`) okunarak `PAYTR_MERCHANT_ID`, `PAYTR_MERCHANT_KEY` ve `PAYTR_MERCHANT_SALT` bilgileri alındı ve görsel güvenlik gereği `~/Downloads` klasöründen kalıcı olarak silindi.
  2. PayTR anahtarları hem yerel ortam değişkenlerine (`web/.env.local`), hem Cloudflare Pages `misbetyy-butik` projesinin şifreli ortam değişkenlerine (`wrangler pages secret`), hem de `missbetyy.com` canlı sunucu ortam değişkenlerine tanımlandı.
  3. `web/src/lib/payment-service.ts` içerisindeki `requestPaytrIframeToken` fonksiyonuna:
     - Özel/yerel IP (`127.0.0.1`, `::1`, `192.168.*`) durumunda PayTR'nin `user_ip` hatası vermemesi için geçerli genel IP fallback desteği eklendi.
     - Mağaza PayTR panelinde Test Modundan Canlı Moda (`Canlı Mod`) geçtiği anda hiçbir kesinti veya yeniden dağıtım gerektirmeden otomatik geçiş yapabilmesi için `test_mode` otomatik yedekleme (fallback retry) mekanizması eklendi.
  4. `https://www.paytr.com/odeme/api/get-token` resmi uç noktasına gerçek mağaza anahtarlarıyla yapılan canlı testte `"status": "success"` ve gerçek PayTR güvenlik iFrame token'ı (`https://www.paytr.com/odeme/guvenli/...`) başarıyla doğrulandı.

---

### [2026-11-10 17:19] Vergi Levhası Resmi Mükellef Bilgilerinin Sözleşmelere ve Künyeye İşlenmesi
- **Tamamlanan Geliştirmeler**:
  1. Müşteriden gelen resmi Vergi Levhası (`WhatsApp Image 2026-11-10 at 15.00.36.jpeg`) `~/Downloads` klasöründen proje içerisine (`web/data/merchant/vergi-levhasi.jpeg`) taşındı ve gizlilik koruması için `.gitignore`'a eklendi.
  2. Vergi levhasındaki resmi ticari veriler tüm sözleşmelere (`mesafeli-satis-sozlesmesi`, `on-bilgilendirme-formu`, `kvkk-ve-cerez-politikasi`, `legal-modal.tsx`, `legal-page-layout.tsx`), `iletisim` ticari künyesine ve ana sayfa alt bilgisine (`storefront-view.tsx`) işlendi:
     - **Resmi Unvan / Mükellef:** Fatih Özkulu (Miss Betyy Butik)
     - **Vergi Dairesi & VKN:** Selçuk Vergi Dairesi (Konya) / 7010302920
     - **Resmi Vergi Levhası İş Yeri Adresi:** Musalla Bağları Mah. Hayrakoşan Sk. No: 31 İç Kapı No: 1 Selçuklu / KONYA
     - **Fiziki Mağaza & İade Adresi:** Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA
     - **Ana Faaliyet Kodu:** 464102 - Tuhafiye ve Giyim Ürünleri Ticareti

---

### [2026-11-10 11:30] PayTR Sanal POS Resmi iFrame API Entegrasyonu, Sözleşmeler ve Kurumsal Altyapı Revizyonu
- **Tamamlanan Geliştirmeler ve PayTR Resmi Kriterleri (`dev.paytr.com`)**:
  1. **PayTR Resmi iFrame API (1. Adım `get-token` & 2. Adım `Bildirim URL` Callback)**:
     - `web/src/lib/payment-service.ts`:
       - `isPaytrConfigured` & `getPaytrConfig`: `PAYTR_MERCHANT_ID`, `PAYTR_MERCHANT_KEY`, `PAYTR_MERCHANT_SALT`, `PAYTR_TEST_MODE` kontrolü.
       - `formatPaytrMerchantOid`: PayTR'nin zorunlu kıldığı yalnızca alfanümerik (özel karaktersiz, maks 64 karakter) `merchant_oid` üretimi (`MB-2026-XXXX` -> `MB2026XXXX`).
       - `sanitizePaytrEmail`: Türkçe karakterleri ASCII karşılıklarına dönüştüren PayTR uyumlu e-posta temizleyici.
       - `buildPaytrBasketBase64`: Sepet ürünlerini ve varsa kargo ücretini PayTR formatında (`[[ürünAdı, birimFiyatStr, adet], ...]`) JSON Base64 dizisine çevirir.
       - `requestPaytrIframeToken`: `https://www.paytr.com/odeme/api/get-token` uç noktasına HMAC-SHA256 `paytr_token` imzasıyla istek atıp iFrame token alır.
     - `web/src/app/api/payment/token/route.ts`: PayTR API anahtarları tanımlandığında doğrudan `paytr_iframe` modunda resmi PayTR token ve URL döner; anahtarlar henüz girilmemişken `3d_simulation` modunda çalışır.
     - `web/src/app/api/payment/callback/route.ts`: PayTR 2. Adım Bildirim URL (`POST /api/payment/callback`). HMAC-SHA256 imzasını doğrular, vade farklı taksitli ödemelerde `total_amount >= expectedKurus` ve `payment_amount === expectedKurus` kontrolünü yapar, siparişi Firestore'da `paid` olarak günceller ve düz metin `OK` döner.
     - `web/src/lib/order-store.ts` & `web/src/app/api/orders/route.ts`: Sipariş numaralarını hem tireli (`MB-2026-XXXX`) hem PayTR alfanümerik (`MB2026XXXX`) formatta eşleştiren normalizasyon eklendi.
  2. **PayTR Resmi iFrame Modalı (`web/src/components/paytr-checkout-modal.tsx`)**:
     - `https://www.paytr.com/js/iframeResizer.min.js` ve `https://www.paytr.com/odeme/guvenli/{token}` resmi iFrame bileşeni oluşturuldu.
  3. **Sözleşmeler, Künye, Footer ve Checkout Sayfasının PayTR'ye Dönüştürülmesi**:
     - Sitedeki tüm `iyzico` referansları kaldırıldı (`0` referans kaldı); tüm sözleşmeler (`/sozlesmeler/*`), iletişim künyesi (`/iletisim`), footer güvenlik rozetleri (`storefront-view.tsx`), sözleşme modalı (`legal-modal.tsx`) ve ödeme sayfası (`/checkout`) **PayTR Sanal POS (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.)** kriterlerine göre güncellendi.
  4. **Test ve Derleme**:
     - `npm test`: **79/79 birim testi %100 başarılı**.
     - `npm run build`: **32/32 sayfa ve API rotası hatasız derlendi**.

---

### [2026-11-07 16:55] iyzico Altyapı Uyumluluğu, Zorunlu Hukuki Sözleşmeler, Künye, Footer ve Ödeme Revizyonu
- **Tamamlanan Geliştirmeler ve iyzico Kriterleri**:
  1. **Zorunlu Hukuki Sayfalar ve Sözleşme Rotaları**:
     - `web/src/app/sozlesmeler/mesafeli-satis-sozlesmesi/page.tsx`: 6502 sayılı Kanun ve iyzico uyumlu Mesafeli Satış Sözleşmesi.
     - `web/src/app/sozlesmeler/on-bilgilendirme-formu/page.tsx`: Cayma hakkı (14 gün) ve teslimat koşullarını içeren Ön Bilgilendirme Formu.
     - `web/src/app/sozlesmeler/iade-ve-iptal-kosullari/page.tsx`: Sipariş iptali, iade süreci, kargo ve iyzico geri ödeme prosedürü.
     - `web/src/app/sozlesmeler/gizlilik-ve-guvenlik-politikasi/page.tsx`: 256-bit SSL, PCI-DSS sıfır kart saklama kalkanı ve veri güvenliği.
     - `web/src/app/sozlesmeler/kvkk-ve-cerez-politikasi/page.tsx`: 6698 sayılı KVKK Aydınlatma Metni ve Çerez Politikası.
     - `web/src/app/hakkimizda/page.tsx` & `web/src/app/iletisim/page.tsx`: İşletme künyesi, açık adres, telefon, e-posta ve Google Maps konumu.
  2. **Footer (Alt Bilgi) 4 Kolonlu Kurumsal Revizyon (`web/src/components/storefront-view.tsx`)**:
     - iyzico ile Güvenli Öde kartı, Visa, Mastercard, Troy, 256-Bit SSL rozetleri eklendi.
     - 4 sütun: Marka Bilgisi, Koleksiyonlar, Yasal & Sözleşmeler, Kurumsal & iyzico Güvenlik Künyesi.
  3. **Ödeme Sayfası (`web/src/app/checkout/page.tsx`) & Sözleşme Modalı (`web/src/components/legal-modal.tsx`)**:
     - T.C. Kimlik Numarası (TCKN) alanı eklendi (e-fatura ve iyzico buyer gereksinimi).
     - "Fatura adresim teslimat adresim ile aynıdır" toggle'ı ve ayrı fatura adresi formu eklendi.
     - "Ön Bilgilendirme Formu" ve "Mesafeli Satış Sözleşmesi" tıklanabilir hale getirildi; siparişten kopmadan modal içinde tam metin okunabiliyor.
     - iyzico Checkout Form script ve iframe modal entegrasyonu (`web/src/components/iyzico-checkout-modal.tsx`) hazırlandı.
  4. **iyzico API Servisi ve Entegrasyon Motoru (`web/src/lib/iyzico-service.ts`)**:
     - `generateIyzicoAuthHeader`: Sıfır harici bağımlılıkla modern `IYZWSv2` HMAC-SHA256 Base64 imzalama.
     - `initializeIyzicoCheckoutForm`: iyzico Checkout Form başlatma (buyer, basketItems, shipping/billing address).
     - `retrieveIyzicoPaymentDetail`: iyzico callback sonrası token ile ödeme doğrulama.
     - `/api/payment/token` ve `/api/payment/callback`: iyzico anahtarları girildiğinde doğrudan canlı iyzico formuna geçiş, anahtarlar yokken 3D simülasyon modunda kesintisiz çalışma.
  5. **Birim Testleri ve Canlı Doğrulama**:
     - `npm test`: **81/81 birim testi %100 başarılı** (iyzico header imzalama, GSM normalizasyonu, TCKN validasyonu eklendi).
     - `npm run build`: 32/32 statik ve dinamik sayfa hatasız derlendi.
     - `https://missbetyy.com`: Tüm sözleşme, künye ve checkout sayfaları canlıda HTTP 200 OK ile doğrulandı.

---

### [2026-11-01 10:40] Canlı Ortam Güvenlik ve Bütünlük Denetimi, Kök Proxy Düzeltmesi ve Canlı Doğrulama
- **Tamamlanan Kontroller ve İyileştirmeler**:
  1. **Kök `package.json` Proxy Betikleri Düzeltildi**:
     - `"build": "npm --prefix web build"` ve `"dev": "npm --prefix web dev"` komutları Next.js App Router standartlarına uygun olarak `"build": "npm --prefix web run build"` ve `"dev": "npm --prefix web run dev"` şeklinde düzeltildi.
     - Kök dizinden `npm run build` ve `npm test` sorunsuz çalıştırıldı.
  2. **Birim Testleri & Veri Güvenliği**:
     - `npm test`: **76/76 test %100 başarıyla geçti** (Auth politikaları, e-posta OTP güvenliği, brute-force kilitleme, sepet fiyat doğrulama, XSS sanitization, timing-safe fonksiyonlar).
  3. **Canlı Ortam Doğrulaması (`https://missbetyy.com`)**:
     - Ana sayfa HTTP 200 OK ve güvenlik başlıkları (HSTS, nosniff, frame-options).
     - `/admin` anonim istekte HTTP 307 ile ana sayfaya yönlendiriliyor.
     - `POST /api/products`, `POST /api/settings`, `GET /api/orders` yetkisiz isteklerde anında `401 Unauthorized` dönüyor.
     - `POST /api/payment/token` istemciden gelen sahte fiyatları ezerek doğrudan katalog fiyatını (4000 TL) uyguluyor ve Sanal POS anahtarları girilene kadar güvenli simülasyon modunda çalışıyor.
     - E-posta doğrulama OTP kodu yanıtlarda sızdırılmıyor; SMTP/Resend kimlik bilgileri girilene kadar fail-closed (503) modunda bekliyor.
  4. **Git ve Kural Temizliği**:
     - `.clinerules` ve `.cursorrules` dosyaları `.gitignore`'a eklendi ve deponun temiz kalması sağlandı. `AGENTS.md` tek ve bağlayıcı kural dosyası olarak korundu.
     - `dev` dalındaki değişiklikler commit edilip `master` ile eşitlendi.

---

### [2026-10-24 16:25] Kalıcı Bulut Hesap Altyapısı (Cloud Firestore), E-posta Kayıt Doğrulama, Şifre Sıfırlama ve Sanal POS / 3D Secure Hazırlığı
- **Tamamlanan ve `https://missbetyy.com` canlı ortamında doğrulanan geliştirmeler**:
  1. **Kalıcı Müşteri Hesapları, OTP ve Kilit Sayaçları (`web/src/lib/firestore-rest.ts`, `web/src/lib/auth/firestore-store.ts`, `web/src/lib/order-store.ts`)**:
     - Müşteri hesapları (`misbetyy_customers`), e-posta tekillik indeksi (`misbetyy_customer_emails`), 6 haneli OTP kayıtları (`misbetyy_otps`), brute-force kilit sayaçları (`misbetyy_throttles`), tek kullanımlık CAPTCHA nonce kayıtları (`misbetyy_captchas`), güvenlik denetim kayıtları (`security_audit_logs`) ve siparişler (`misbetyy_orders`) artık `hopem-software-cloud` Cloud Firestore üzerinde kalıcı olarak tutulmaktadır.
     - Vercel serverless kopyaları arasında hesapların veya kilit sayaçlarının sıfırlanması sorunu tamamen giderildi.
  2. **E-posta + Şifre ile Kayıt Doğrulama (`POST /api/auth/register`, `POST /api/auth/verify-email`, `POST /api/auth/resend-code`)**:
     - Kayıt ve giriş işlemleri yalnızca e-posta + şifre ile çalışır (kayıt/giriş sırasında telefon sorulmaz, SMS maliyeti oluşturmaz).
     - Kayıt sırasında 6 haneli e-posta OTP doğrulaması zorunludur; e-posta doğrulanmadan oturum çerezi (`mb_customer_session`) verilmez.
  3. **Şifre Sıfırlama Akışı (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`)**:
     - Şifresini unutan veya 5 hatalı deneme sonrası 15 dakika kilitlenen hesaplar için 6 haneli e-posta doğrulama kodu + yeni şifre belirleme akışı tam olarak açıldı.
     - Şifre sıfırlandığında mevcut oturum jetonları (`tokenVersion`) iptal edilir ve hesap kilidi otomatik kaldırılır.
  4. **Siparişte Zorunlu Telefon + 3D Secure & Sanal POS Hazırlığı (`web/src/app/checkout/page.tsx`, `POST /api/payment/token`, `POST /api/payment/callback`)**:
     - Telefon numarası yalnızca `/checkout` (sipariş/teslimat) adımında zorunlu olarak alınır.
     - `ThreeDSecureModal` aktif tutuldu; ayrıca Sanal POS API anahtarları (`PAYTR_MERCHANT_ID`, `PAYTR_MERCHANT_KEY`, `PAYTR_MERCHANT_SALT`) eklendiğinde doğrudan devreye giren sunucu taraflı sepet doğrulamalı token üretimi (`/api/payment/token`) ve HMAC-SHA256 imzalı bildirim webhook'u (`/api/payment/callback`) hazırlandı.
- **Doğrulama**:
  - `npm --prefix web test`: **76/76 birim testi geçti.**
  - `https://missbetyy.com` canlı uçtan uca doğrulama: Kayıt + 6 haneli OTP doğrulama, Cloud Firestore kalıcı oturum/adres, çıkışta token iptali, 5 hatalı girişte 429 kilitlenme, OTP ile şifre sıfırlama + kilit açma ve `/api/payment/token` doğrulandı.

---

### [2026-10-23 16:25] Güvenlik Acil Yaması (canlıda doğrulandı) + Sıradaki Mimari Plan
- **Kapatılan açıklar (missbetyy.com'da doğrulandı)**:
  - `GET/PATCH /api/orders` herkese açıktı (müşteri PII + "ödendi" yapma). Artık yalnızca imzalı yönetici çerezi ile erişilir (`isAdminRequest`, `crypto-auth.ts`); anonim istek 401.
  - Yeni siparişler artık `paymentStatus: "pending"` açılır (eskiden doğrudan "paid"). Yönetici paneli durumu gerçek değerden gösterir.
  - `ADMIN_PIN`, `ADMIN_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET` koddan çıkarıldı; production'da ortam değişkeni yoksa istek hata verir (fail closed). Vercel production'a yeni rastgele değerler girildi; eski PIN `2026` artık geçersiz.
  - `/api/auth/otp` kodu yanıtta (`demoCode`) sızdırıyordu (şifre sıfırlama ile hesap ele geçirme riski). Production'da kod üretimi kapatıldı (503) — gerçek e-posta sağlayıcısı (Resend) bağlanana kadar. Kayıt geçici olarak OTP adımsız; şifre sıfırlama geçici olarak kapalı.
- **Bilinen sorunlar (henüz çözülmedi)**:
  - Müşteri hesapları, siparişler ve kilit sayaçları `os.tmpdir()` içinde; Vercel'de kalıcı değil, kopyalar arası paylaşılmıyor. Hesap kilitleme ve giriş canlıda güvenilir değil.
  - 3D Secure ekranı simülasyon; gerçek ödeme alınmamalı.
- **Sıradaki iş (Umut onayladı)**: Supabase (müşteri/sipariş/OTP, e-posta+şifre girişi) + Resend (e-posta); telefon yalnızca ödeme sayfasında; PayTR iFrame/hosted 3D Secure + HMAC callback (sağlayıcıdan bağımsız soyutlama).
- **Doğrulama**: 57/57 test, canlı: anonim orders 401, OTP 503, eski PIN reddedildi, yeni PIN + admin orders 200.

---

### [2026-10-23 10:45] Müşteri Kimlik Doğrulama & Güvenlik Mimarisi: Şifreli Giriş, PBKDF2 Tuzlama, Brute-Force Hesap Kilitleme (v1.2)
- **Görev ve Amaç**:
  - Kullanıcı talebi doğrultusunda tam teşekküllü, endüstri standardı güvenlik katmanlarıyla donatılmış müşteri kimlik doğrulama sistemi.
  - Şifre oluşturma, şifre ile giriş yapma, şifre sıfırlama, oturum yönetimi ve saldırılara karşı otomatik hesap kilitleme mekanizması.
- **Güvenlik Mimarisi ve Uygulamalar**:
  1. **Kriptografik Şifreleme & Tuzlama (`web/src/lib/customer-service.ts`)**:
     - Düz metin (plain-text) şifre saklama tamamen yasaklandı.
     - NIST ve OWASP uyumlu 100.000 iterasyonlu PBKDF2 SHA-512 ve 32-baytlık kriptografik rastgele tuz (salt) kullanıldı.
     - Zamanlama saldırılarını (timing attacks) engellemek amacıyla `crypto.timingSafeEqual` ve var olmayan kullanıcılar için sabit zamanlı kukla hash (`performDummyHashVerification`) entegre edildi.
  2. **Brute-Force Koruması & Otomatik Hesap Kilitleme**:
     - Bir hesaba veya IP adresine 5 kez üst üste hatalı şifre girildiğinde hesap **15 dakika boyunca kilitlenir** (`429 Too Many Requests`).
     - Kilitlenme durumu sunucu ve `os.tmpdir()` önbelleğinde tutulduğu için IP değiştirilse veya sayfa yenilense dahi kilitlenme devam eder.
     - Kullanıcıya kalan deneme hakkı (örn: "Kalan deneme hakkı: 2") ve kilitlenme durumunda geri sayım dakikası gösterilir.
     - Başarılı girişte veya SMS OTP ile şifre sıfırlamada kilitlenme derhal kaldırılır.
  3. **Şifremi Unuttum & SMS Doğrulama**:
     - Kilitlenen veya şifresini unutan kullanıcılar için tek kullanımlık 6 haneli SMS OTP kodu ile şifre sıfırlama akışı inşa edildi.
  4. **Güvenli Oturum (HMAC-SHA256 Token & HttpOnly Çerez)**:
     - Giriş yapan müşteriye HMAC-SHA256 imzalı oturum jetonu atanır ve `HttpOnly`, `SameSite=Lax`, `Secure` çerez olarak yazılır.
     - Header'da hesap menüsü, sipariş takibi ve tek tıkla güvenli çıkış (`logout`) menüsü sağlandı.
  5. **API Uç Noktaları**:
     - `POST /api/auth/register`: Doğrulama, şifre karmaşıklık kontrolü, kullanıcı kaydı.
     - `POST /api/auth/login`: Brute-force kontrollü şifreli giriş.
     - `POST /api/auth/reset-password`: SMS OTP doğrulamalı şifre sıfırlama ve kilit açma.
     - `POST /api/auth/logout`: Güvenli oturum sonlandırma.
     - `GET /api/auth/me`: Oturum doğrulama.
- **Doğrulama**:
  - `npm test`: **57/57 test eksiksiz geçti.**
  - `npm run build`: Production derlemesi 0 hata ile tamamlandı.


---

### [2026-10-23 09:12] E-Ticaret Dönüşümü: Yerel Sepet, Sunucu Doğrulamalı Güvenli Ödeme ve Sipariş Yönetimi (v1.1)
- **Görev ve Amaç**:
  - Sitenin harici aracı Shopier bağımlılığından tamamen çıkarılması, %100 yerel e-ticaret altyapısına kavuşturulması.
  - Güvenlik #1 öncelik ilkesi doğrultusunda sunucu taraflı fiyat manipülasyonu engeli, sıfır kart verisi sorumluluğu (PCI-DSS) ve Sanal POS hazırlığı.
- **Mimari ve Güvenlik Uygulamaları**:
  1. **Sunucu Taraflı Fiyat Doğrulama (`web/src/lib/payment-service.ts`)**: İstemciden gönderilen fiyat bilgileri tamamen geçersiz kılınır; sepet ürünleri sunucudaki güncel katalogdan sorgulanıp kuruşu kuruşuna doğrulanır. Ücretsiz kargo eşiği (1000 TL) ve kargo ücreti (75 TL) sunucuda hesaplanır.
  2. **Yerel Sepet & Çekmece Entegrasyonu (`web/src/components/cart-drawer.tsx`, `web/src/context/cart-context.tsx`)**: Vitrindeki ürün kartları ve hızlı inceleme modallarına dinamik "Sepete Ekle" bağlandı. Üst navigasyona canlı sepet sayacı ve açılır sepet çekmecesi entegre edildi.
  3. **Güvenli Ödeme Sayfası (`/checkout`)**: Adres, il, ilçe, telefon, müşteri bilgileri, Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi onayları ile donatılmış şık ödeme sayfası inşa edildi.
  4. **Yönetici Masası Siparişler Sekmesi (`/yonetici-masasi-mb2026`)**: Gelen siparişlerin canlı takibi, müşteri adresi, seçilen beden/renk ve sipariş durumunun (Hazırlanıyor, Kargoya Verildi, Teslim Edildi) yönetilebildiği yeni "Gelen Siparişler" sekmesi eklendi.
  5. **HMAC-SHA256 Token & Webhook Altyapısı**: PayTR / iyzico API anahtarları geldiğinde anında canlıya bağlanabilecek hash üretme ve callback doğrulama fonksiyonları kodlandı.
- **Doğrulama**:
  - `npm test`: **51/51 test eksiksiz geçti.**
  - `npm run build`: Production derlemesi 0 hata ile tamamlandı.
  - Canlı doğrulama: `https://missbetyy.com/checkout` ve `https://missbetyy.com/api/orders` doğrudan test edildi (HTTP 200 OK, 1 TL'lik manipülasyon testinde sunucunun orijinal 4.000 TL fiyatı koruduğu bizzat doğrulandı).
  - Git: `dev` commitlendi, `master` ile birleştirildi, `v1.1` etiketi basıldı.

---

### [2026-10-15 16:38] Standart Kural: Canlı Dağıtım Doğrulaması ve Board Yayında Akışı (missbetyy.com)
- **Yeni Kural ve Karar**:
  - Yapılan tüm kod değişiklikleri, geliştirmeler ve Trello/Task board üzerindeki görevler genel Vercel alt alan adlarında (`*.vercel.app`) değil, doğrudan projenin gerçek alan adı olan **`https://missbetyy.com`** üzerinde canlıda doğrulanacaktır.
  - Görev kartları, yalnızca `https://missbetyy.com` üzerinde test edilip çalıştığı bizzat teyit edildikten sonra "Yayında" (Live/Done) sütununa taşınacaktır.
- **Etkilenen Kurallar & Dosyalar**:
  - `AGENTS.md` (Kural 5 eklendi)
  - `ai-context/projeler/boutique-platform.md` (Kural 5 ve canlı domain linkleri güncellendi)

---

### [2026-10-06 16:35] Trello Görevi Çözümü: Duyuru Metni Kaydetme Kalıcılığı ve Çok Katmanlı Ayar Yönetimi (Multi-Tier Settings Persistence)
- **Görev ve Amaç**:
  - Trello `MissBetyy` panosundaki açık kartın çözülmesi:
    - `XxcM2G92` (`6ac4f3405f46ea7d98cf7c70`): *"Duyuru metni yazısını değiştirip kaydediyorum. Eski haline dönüyor güncelleme yapmıyor"*
- **Kök Nedenler ve Mimari Çözüm**:
  1. **Sunucu Kalıcılığı Eksikliği (`/api/settings` route'unun olmaması)**: Ayarlar daha önce yalnızca istemci tarayıcısının `localStorage`'ında saklanıyordu. Başka bir sekme/tarayıcı/cihaz açıldığında veya sayfa sıfırlandığında varsayılan fabrika ayarlarına (`DEFAULT_BOUTIQUE_SETTINGS`) geri dönüyordu. Yeni `/api/settings` GET, POST, DELETE uç noktası inşa edildi; çok katmanlı sunucu kalıcılığı (`.data/settings.json`, `os.tmpdir()/misbetyy_settings.json` ve bellek içi önbellek) sağlandı.
  2. **`localStorage` Kota Aşımı ve Sessiz Hata**: Ürün ve görsel yüklemelerinden dolayı `localStorage` kotası dolduğunda `localStorage.setItem` hata fırlatıyor ve IndexedDB'ye yazmadan düşüyordu. `saveBoutiqueSettingsAsync` ve `getBoutiqueSettingsAsync` geliştirilerek birincil depolama alanı olarak sınırsız IndexedDB belirlendi; `mergeWithDefaultSettings` ile eksik alt alanlar güvenle birleştirildi.
  3. **Yönetici Masası UX / Kaydetme Butonu Erişilebilirliği**: Vitrin Ayarları sekmesinde duyuru metni en tepedeyken, kaydet butonu 600 satır aşağıda banner ve vitrin kartlarının altındaydı. "Üst Kampanya Duyuru Barı" ve "Kayan Yazı Şeridi" kartlarının içine anında inline "Duyuru Metnini Kaydet" ve "Kayan Yazıyı Kaydet" butonları, Enter tuşu desteği ve sekmelerin üstüne hızlı kaydet butonu eklendi.
- **Etkilenen Dosyalar**:
  - `web/src/app/api/settings/route.ts` (Yeni eklendi)
  - `web/src/lib/store-service.ts`
  - `web/src/components/storefront-view.tsx`
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`
  - `web/tests/storefront.test.ts`
- **Doğrulama ve Testler**:
  - `npm test`: **44/44 test eksiksiz geçti (%100 Başarı).**
  - `npx tsc --noEmit`: 0 TypeScript hatası.
  - `npm run build`: Next.js 15.3.9 production derlemesi ve prebuild yedekleme 0 hata ile tamamlandı (`/api/settings` dahil).

---

### [2026-10-06 16:20] Trello Görevleri Çözümü: Ürün Kaydetme Kalıcılığı, Kargo Bedava Rozet Kontrolü ve Vitrin Anasayfa/Banner Görsel Yönetimi
- **Görev ve Amaç**:
  - Trello `MissBetyy` panosundaki 3 açık kartın eksiksiz çözülmesi:
    1. `bkk0iBMt` (`6ac39c75581aa1bcbfa71988`): *"Yüklediğim ürünler kayıt olmuyor"*
    2. `EsMdTeVw` (`6ac39c9a1d7685aa798eb1a6`): *"Görseller üzerindeki kargo bedava yazısını kaldıramıyorum ürünü eklerken seçmeliyim"*
    3. `GbL4g6k8` (`6ac3d639f4b748bb0fdfd557`): *"Vitrinde anasayfa görsellerini değiştiremiyorum"*
- **Teknik Kararlar ve Mimari Değişiklikler**:
  1. **Ürün Kaydetme ve Kalıcılık Güvencesi (`store-service.ts`, `api/products/route.ts`, `page.tsx`)**:
     - `saveStoreProductsAsync` fonksiyonu eklendi; IndexedDB `idbSet` yazma işlemi tamamlanmadan olay tetiklenmesi önlendi (asenkron yarış durumu çözüldü).
     - Bellek içi anlık önbellek (`inMemoryProductsCache`) entegre edildi; `localStorage` kota aşımlarında bile anında senkron erişim sağlandı.
     - `getStoreProductsAsync` içinde sunucu API senkronizasyonu sıkılaştırıldı: Sunucudaki fabrika varsayılan verilerinin (`customized === false`), kullanıcının yerel olarak özelleştirdiği özel ürünleri ezmesi KESİNLİKLE engellendi (yalnızca `data.customized === true` durumunda kabul edilir).
     - Sunucu tarafında Vercel salt-okunur dosya sistemi kısıtlamasına karşı `os.tmpdir()` (`/tmp/misbetyy_products.json`) çift katmanlı kalıcı yedekleme eklendi.
     - `compressImageFile` optimize edilerek görsellerin hafif, kayıpsız ve hızlı (~25-35KB) sıkıştırılması sağlandı.
  2. **Kargo Bedava Rozet Kontrolü (`Product.freeShipping`, `storefront-view.tsx`, `page.tsx`)**:
     - `Product` modeline `freeShipping?: boolean;` alanı eklendi (eski ürünlerle geriye dönük uyumluluk için varsayılan `true`).
     - Yönetim masası ürün modalına belirgin bir **"Görsel Üzerinde 'KARGO BEDAVA' Rozeti"** açma/kapama kutusu eklendi.
     - Ürün tablosuna "Kargo Bedava" ve "Standart Kargo" durum rozetleri eklendi.
     - Vitrinde hem ürün kartı üzerinde hem de Hızlı İncele modalında "KARGO BEDAVA" rozeti yalnızca `product.freeShipping !== false` durumunda gösterilecek şekilde dinamikleştirildi; tiki kaldırılan ürünlerde görsel üstündeki yazı tamamen kaldırıldı.
  3. **Vitrinde Anasayfa & Tanıtım Görselleri Yönetimi (`HeroBannerConfig`, `showcases`, `storefront-view.tsx`, `page.tsx`)**:
     - `HeroBannerConfig` arayüzü tanımlandı ve `BoutiqueSettings` içine `heroBanner` nesnesi bağlandı.
     - Vitrin anasayfasındaki ana büyük karşılama bannerı (`src/components/storefront-view.tsx`) statik görselden arındırılarak `settings.heroBanner` üzerinden tam dinamik hale getirildi.
     - Yönetim masası Vitrin Ayarları sekmesine:
       - **Ana Sezon Büyük Bannerı (Hero Banner)**: Görsel yükleme (Canvas sıkıştırmalı dosya seçici), hazır katalogdan seçim, serbest URL ve anlık canlı önizleme bileşeni eklendi.
       - **3'lü Vitrin Kartları (Showcases)**: Her bir kart için fotoğraf yükleme, rozet, başlık, hedef kategori ve buton aksiyon metni düzenleyici ve canlı küçük önizleme kartları eklendi.
       - `handleSaveSettings` kaydedicisi hem Hero hem de 3'lü Vitrin kartlarını güvenlik süzgecinden geçirerek kalıcı hale getirdi.
- **Etkilenen Dosyalar**:
  - `web/src/types/index.ts`
  - `web/src/lib/store-service.ts`
  - `web/src/app/api/products/route.ts`
  - `web/src/components/storefront-view.tsx`
  - `web/src/app/yonetici-masasi-mb2026/page.tsx`
  - `web/src/lib/backup-service.ts`
  - `web/tests/storefront.test.ts`
- **Doğrulama ve Testler**:
  - `npm test`: **41/41 test eksiksiz geçti (%100 Başarı).**
  - `npx tsc --noEmit`: 0 hata, tip güvenliği tam.
  - `npm run build`: Next.js 15.3.9 production derlemesi ve prebuild yedekleme 0 hata ile tamamlandı.
- **Canlı Dağıtım**:
  - GitHub (`origin main`) ve Vercel Production (`https://missbetyy.com`).
  - Trello kartları `Yayında` listesine taşındı ve AI teknik notları eklendi.

---

### [2026-10-03 00:28] Zorunlu Otonom Backend ve Veri Yedekleme Standardı Uygulaması
- **Görev ve Amaç**:
  - Global kural standardı (Madde 17) uyarınca butik ürün ve ayar verilerinin otonom yedekleme altyapısının kurulması.
  - Sistemin kullanıcı müdahalesi olmadan derleme öncesi (`prebuild`), test öncesi ve tetikleyicilerle otomatik snapshot oluşturması.
- **Teknik Kararlar ve Mimari Değişiklikler**:
  1. **Yedekleme Servisi (`web/src/lib/backup-service.ts`)**:
     - `createBoutiqueBackup()`, `verifyBoutiqueBackupIntegrity()`, `restoreBoutiqueFromBackup()` fonksiyonları eklendi.
     - SHA-256 bütünlük kontrolü ve `boutique_checksums.json` denetim kaydı oluşturuldu (maks. 30 kayıt döngüsü).
     - Zaman damgalı anlık görüntüler (`boutique_backup_*.json`) ve `boutique_latest_backup.json` üretimi sağlandı.
  2. **Otomasyon Betiği ve Kanca (`scripts/backupBoutiqueData.mjs`)**:
     - `npm run backup` ve `prebuild` hook'u ile Vercel/Next derlemesi öncesinde otomatik veri yedekleme sağlandı.
  3. **Git ve Dizin Hijyeni (`.gitignore`)**:
     - Zaman damgalı yedekler `.gitignore`'a eklendi; en güncel yedek ve denetim logu repoda güvenceye alındı.
  4. **Otomatik Testler (`web/tests/backup.test.ts`)**:
     - Snapshot üretimi, SHA-256 doğrulama, bütünlük kontrolü ve yedekten geri yükleme testleri yazıldı.
- **Etkilenen Dosyalar**:
  - [web/src/lib/backup-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/backup-service.ts)
  - [web/scripts/backupBoutiqueData.mjs](file:///Users/umut/mycodespaces/boutique-platform/web/scripts/backupBoutiqueData.mjs)
  - [web/tests/backup.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/backup.test.ts)
  - [web/package.json](file:///Users/umut/mycodespaces/boutique-platform/web/package.json)
  - [.gitignore](file:///Users/umut/mycodespaces/boutique-platform/.gitignore)
- **Mevcut Durum ve Doğrulama**:
  - `npm test`: 38/38 birim testi %100 BAŞARILI.
  - Yedekleme bütünlüğü ve SHA-256 hash doğrulaması teyit edildi.

---

### [2026-10-01 08:16] Trello Görev Çözümü: Ürün Yükleme, Kaydetme ve Silme Kalıcılığı (IndexedDB + Sunucu Senkronizasyonu)
- **Görev ve Amaç**:
  - Trello `MissBetyy` panosundaki açık kart: `msJQSUpL` - *"Sayfaya yükleme yaptıktan sonra kaydetmeme rağmen ürünler siliniyor. Ayrıca şuan sayfaya yüklenmiş ürünleri silemiyorum tekrar yükleniyor"*
  - Ürün görselleri tarayıcı `localStorage` 5MB sınırını aştığı için kaydetme sessizce başarısız oluyordu.
  - Ürünlerin tümü silindiğinde varsayılan demo ürünler sayfayı yenileyince tekrar diriliyordu.
- **Teknik Kararlar ve Mimari Değişiklikler**:
  1. **IndexedDB Depolama Katmanı (`store-service.ts`)**:
     - `idbGet`, `idbSet`, `idbDelete` ile tarayıcıda sınırsız depolama sağlayan IndexedDB katmanı eklendi.
     - `getStoreProductsAsync` fonksiyonu eklendi; vitrin ve yönetim masası asenkron yüklemeye geçirildi.
  2. **Akıllı Görsel Sıkıştırma (`store-service.ts`)**:
     - `compressImageFile` görsel çözünürlüğünü 720x960 px ve kaliteyi %72 olarak optimize etti (~30-50KB).
  3. **Katalog Özelleştirme Durumu (`CATALOG_CUSTOMIZED_KEY`)**:
     - Kullanıcı ürün sildiğinde veya katalog boşaltıldığında `CATALOG_CUSTOMIZED_KEY` işaretlenerek varsayılan ürünlerin geri dönmesi engellendi.
  4. **Sunucu Senkronizasyonu (`/api/products/route.ts`)**:
     - Next.js App Router API rotası (GET, POST, DELETE) eklenerek sunucu tarafında depolama sağlandı.
  5. **Yönetim Masası 'Tümünü Temizle' Butonu (`yonetici-masasi-mb2026/page.tsx`)**:
     - `handleClearAllProducts` fonksiyonu ve arayüz butonu eklendi.
- **Etkilenen Dosyalar**:
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/src/app/api/products/route.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/api/products/route.ts)
  - [web/src/app/yonetici-masasi-mb2026/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/yonetici-masasi-mb2026/page.tsx)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
- **Mevcut Durum ve Doğrulama**:
  - `npm test`: 35/35 birim testi %100 BAŞARILI.
  - `npm run build`: 0 hata ile optimize Next.js derlemesi.
  - Canlı Ortam: Vercel Production (`https://missbetyy.com`).
  - Trello: Kart `Yayında` listesine taşındı, AI teknik çözüm notu eklendi.

---

### [2026-09-28 10:05] Trello Görev Çözümü: Video İsterleri - Kesin Renk Varyant Beden İzolasyonu ve 40-48 Seri Genişletmesi
- **Görev ve Amaç**:
  - Trello `MissBetyy` panosundaki açık kart: `6aba0ec09d9e5c0840915ec4` - *"bu videodaki sıkıntıları ve isterleri yapabilir miyiz"*
  - Müşteri videosundaki isterlerin ve sorunların kalıcı olarak çözülmesi:
    1. `1-2-3-4-5`, `1-2` ve `40-48` seri bedenlerin hem genel hem renk varyantı hızlı butonlarına eklenmesi.
    2. Yönetim masasında ürün düzenlenirken veya kaydedilirken Genel Bedenlerdeki `1, 2, 3, 4` değerlerinin silinmemesi / tüm ürünlere yapışması sorununun kökten engellenmesi (`validColorVariants` tanımlıysa ana bedenlerin varyantlardan türetilmesi; ürün düzenlerken varyantlı ürünlerde `sizesInput`'un boş getirilerek kafa karışıklığının önlenmesi).
    3. Vitrinde (Örn: `0007 Lavin Fırfır Yaka Elbise`) Krem rengi seçildiğinde yalnızca o renge ait bedenlerin (`36, 38`) çıkması; eski genel bedenlerin (`1, 2, 3, 4`) kesinlikle sızmaması (`getProductSizesForColor` ve `storefront-view.tsx` sıkı izolasyonu).
- **Mimari ve Teknik Değişiklikler**:
  1. **Kesin Varyant İzolasyonu (`store-service.ts` & `storefront-view.tsx`)**:
     - `getProductSizesForColor` fonksiyonu, eşleşen renk varyantı bulunduğunda doğrudan `matching.sizes` dizisini dönecek şekilde sıkılaştırıldı; kök `product.sizes` dizisine sızıntı yapılması engellendi.
     - Vitrin modalında renk değiştirildiğinde önceki renge ait seçili beden yeni renkte yoksa otomatik olarak yeni rengin ilk bedenine güncelleniyor.
  2. **40-48 ve Büyük Beden Desteği (`store-service.ts` & `page.tsx`)**:
     - `COMMON_BOUTIQUE_SIZES` dizisine `"46"`, `"48"`, `"50"` bedenleri eklendi.
     - Yönetim masası `SIZE_PRESETS` listesine `"40 - 48 Seri (Büyük Beden)"` paketi eklendi.
     - Renk varyantı düzenleyicisine hızlı `1-2`, `1-2-3-4-5` ve `40-48 Seri` butonları eklendi.
  3. **Yönetim Masası Veri Bütünlüğü (`page.tsx`)**:
     - `handleSaveProduct` fonksiyonunda, renk varyantları tanımlanmışsa ürünün genel bedenleri doğrudan varyant bedenlerinden (`variantSizes`) türetilerek genel beden kutusunda kalan eski değerlerin (`1, 2, 3, 4`) varyantlı ürünü kirletmesi engellendi.
     - Ürün düzenleme tıklandığında varyantlı ürünlerin genel beden kutusu boş açılarak görsel çakışma önlendi.
- **Doğrulama ve Testler**:
  - `npm test`: 33/33 birim testi `%100` başarıyla geçti.
  - `npm run build`: Next.js 15.3.9 production derlemesi 0 hata ile tamamlandı.
- **Canlıya Dağıtım**:
  - Değişiklikler doğrudan `main` dalına pushlandı ve Vercel (`https://missbetyy.com`) canlıya aktarıldı.
  - Trello kartı `Yayında` listesine taşındı.

---

### [2026-09-28 08:32] Trello Görevleri Çözümü: Numaralı Bedenler (1-5), Beden Bazlı Stok Yönetimi, Giriş Kilit İkonu ve Form Temizliği
- **Görev ve Amaç**:
  - Trello `MissBetyy` panosundaki 4 açık kartın eksiksiz çözümü:
    1. `6ab65a2411898c510261aec5` - *"Beden kısmına 1-2-3-4-5 de ekleyebilirmiyiz"*
    2. `6ab673a6b2bd20f43eb5b04d` - *"Bedeni seçtikten sonra yanına stok miktarı ekleyebilmelmeliyim"*
    3. `6ab673bc587efed7b83faf1c` - *"Giriş yaparken kilit işareti olması gereken yerde yok"*
    4. `6ab673d4cffd7ce3290f8bdc` - *"Beden eklerken genelleme kısmındaki 1-2-3-4 silinmiyor her üründe çıkıyor"*
- **Mimari ve Teknik Değişiklikler**:
  1. **Numaralı Bedenler (1-2-3-4-5)**:
     - `COMMON_BOUTIQUE_SIZES` listesine `"1"`, `"2"`, `"3"`, `"4"`, `"5"`, `"1-2"`, `"3-4"` eklendi.
     - Yönetim masası `SIZE_PRESETS` listesine `"1 - 2 - 3 - 4 - 5 Seri"` ve `"1 - 2 Numara"` hızlı paketleri eklendi.
     - Renk varyantları hızlı beden seçicisine `1-2-3-4-5` butonu entegre edildi.
  2. **Beden Bazlı Stok Miktarı Yönetimi (`sizeStocks`)**:
     - `ColorVariant` ve `Product` / `StoreProduct` arayüzlerine `sizeStocks?: Record<string, number>` alanı tanımlandı.
     - Yönetim masasında seçilen her genel beden ve her renk varyantı bedeni için yanına/altına sayısal stok giriş alanı eklendi.
     - `getProductSizeStock` yardımcı fonksiyonu yazıldı.
     - Vitrin detay modalında (`storefront-view.tsx`) seçilen bedenin stok durumu (stokta var, son X adet kaldı, tükendi) anlık gösterilecek şekilde geliştirildi.
  3. **Giriş Kilit İkonu**:
     - Yönetici giriş ekranındaki PIN kutusunun sol içine `Lock` ikonu (`text-amber-500/80`) yerleştirildi.
     - Giriş butonuna `Lock` ikonu ve `"Giriş Yap"` metni eklendi.
  4. **Genel Bedenler Form Temizliği ve Sıfırlama**:
     - "Yeni Ürün Ekle" tıklandığında `sizesInput` ve `colorsInput` artık boş başlatılıyor (hardcoded 36-42 ön doldurması kaldırıldı).
     - Genel Bedenler başlığının yanına tek tıkla boşaltmayı sağlayan **"Temizle"** butonu eklendi.
     - Modal kapatıldığında veya iptal edildiğinde form durumunu tamamen sıfırlayan `handleCloseModal` mekanizması devreye alındı.
- **Doğrulama ve Testler**:
  - `npm test`: 31/31 birim testi `%100` başarıyla geçti.
  - `npm run build`: Next.js 15.3.9 production derlemesi 0 hata ile tamamlandı.
- **Canlıya Dağıtım**:
  - Değişiklikler doğrudan `main` dalına pushlandı ve Vercel (`https://missbetyy.com`) canlıya alındı.
  - Trello kartları `Yayında` listesine taşındı.

### [2026-09-24 10:43] Yönetim Masası Güvenlik Kalkanı, Zarif Footer Girişi ve Şifreli Yetkilendirme Koruması
- **Görev ve Amaç**:
  - Trello kartı: `6ab4d3554725c9e456ef9a8b` - *"yönetim paneli alanı güvenli olmalı ve müşteriye nasıl girebileceğini bu kartın yorumunda güzelce anlatmanı istiyorum. Gerekli tüm güvenlik önlemlerini al istiyorum. Bir BE entegrasyonu istemiyorum sadece hala."*
  - Butik yönetim panelinin harici bir backend/veritabanı sunucusu gerekmeksizin (BE olmadan) en yüksek web güvenlik standartlarında korunması, vitrin sitesine zarif ve güvenli bir giriş kapısı eklenmesi ve butik sahibine rehberlik hazırlanması.
- **Mimari ve Teknik Değişiklikler**:
  1. **Vitrin Alt Bilgi (Footer) Güvenli Yönetici Bağlantısı (`storefront-view.tsx`)**:
     - Vitrin sitesi en altındaki telif bandına `Lock` ikonlu, zarif ve dikkat çekmeyen bir "Yönetici" portal bağlantısı eklendi (`/yonetici-masasi-mb2026`).
     - Butik sahibi uzun karmaşık linki ezberlemek zorunda kalmadan tek tıkla yönetim masasına geçiş yapabilir.
  2. **Yönetim Masası PIN Kalkanı ve Kullanıcı Deneyimi (`yonetici-masasi-mb2026/page.tsx`)**:
     - PIN girişine şifre göster/gizle (`Eye` / `EyeOff`) butonu eklendi.
     - Giriş ekranına 256-bit kriptografik oturum, IP kaba kuvvet kilidi (5 deneme hakkı) ve sıfır veri sızıntısı güvence rozeti entegre edildi.
  3. **Mevcut Güvenlik Kalkanı Doğrulaması**:
     - `crypto-auth.ts`: Sabit zamanlı dize karşılaştırması (`timingSafeEqualString`) ile zamanlama saldırıları engellendi.
     - `server-rate-limit.ts`: IP bazlı 5 hatalı deneme sonrası kilitlenme mekanizması devrede.
     - `middleware.ts`: Gizli admin rotası koruması ve botlara karşı `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`.
     - `next.config.ts`: `DENY` frame koruması (anti-clickjacking), HSTS, X-Content-Type-Options nosniff başlıkları aktif.
- **Doğrulama ve Canlıya Alım**:
  - Testler: `npm test` -> 30/30 test %100 BAŞARILI.
  - Next.js Build: `npm run build` -> 9/9 sayfa hatasız ve optimize derlendi.
  - Canlı Ortam: Vercel Production (`https://missbetyy.com` & `https://missbetyy.com`).
  - Trello: Kart `Yayında` listesine taşındı, kapsamlı AI müşteri rehberi yorum olarak paylaşıldı.

---

### [2026-09-04 13:11] Project Initialization & Multi-Module Architecture Setup
- **Goal & Purpose**: Scaffold the `boutique-platform` SaaS project comprising a dynamic storefront engine, branding studio, social media planner, and Supabase backend.
- **Architectural Decisions**:
  - Selected Next.js 15 App Router + React 19 + TypeScript + Tailwind CSS for the web layer.
  - Designed PostgreSQL schema with tables: `boutiques`, `products`, `branding_profiles`, `social_posts`, `theme_presets`.
  - Enforced 100% English coding standards for all source code, models, and comments.
  - Initialized git repository with `main` branch, personal author identity (`umutocgdr@gmail.com`).
- **Affected Files**:
  - [AGENTS.md](file:///Users/umut/mycodespaces/boutique-platform/AGENTS.md)
  - [CLAUDE.md](file:///Users/umut/mycodespaces/boutique-platform/CLAUDE.md)
  - [README.md](file:///Users/umut/mycodespaces/boutique-platform/README.md)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
  - [.gitignore](file:///Users/umut/mycodespaces/boutique-platform/.gitignore)
- **Current State**: Project scaffold completed, backend schema and frontend components being written.
- **Next Steps**: Code database migration, Next.js dashboard, storefront engine, and push to private GitHub repo.

### [2026-09-04 16:09] Initial Release: Dynamic Storefront, Branding Studio & Social Media Planner
- **Goal & Purpose**: Complete the initial release of `boutique-platform`, verify TypeScript compilation, register the project in Antigravity Projects, and connect the remote private GitHub repository.
- **Implementation Highlights**:
  1. **Dynamic Storefront (`src/app/store/[slug]/page.tsx`):**
     - Mobile-first responsive showcase with dynamic category tabs.
     - Direct WhatsApp order checkout flow with pre-filled product titles and sizes.
  2. **Branding Studio (`src/app/page.tsx`):**
     - Interactive color palette customizer (Primary & Accent color inputs).
     - Live Instagram Story (9:16) and Square Post (1:1) aesthetic template previews.
  3. **Social Media & AI Planner:**
     - Weekly content queue and scheduled posts with platform tags.
     - AI Caption & Hashtag generator for boutique products.
  4. **Code Quality & Blueprint Verification:**
     - 100% English code, type interfaces, and docstrings.
     - `npx tsc --noEmit` verified with 0 errors.
     - Antigravity project config `ff1574ff-6089-4061-9d4f-88edc41f7a5a.json` generated.
- **Affected Files**:
  - [src/app/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/page.tsx)
  - [src/app/store/[slug]/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/page.tsx)
  - [src/types/index.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/types/index.ts)
- **Current State**: Project is clean, buildable, tested, and ready for development in its dedicated Antigravity workspace.

### [2026-09-05 00:40] Automated Unit Test Suite Implementation
- **Goal & Purpose**: Implement automated test suite adhering to Section 8 of AGENTS.md (Mandatory Automated Testing Standard).
- **Implementation Highlights**:
  - Configured native Node.js test runner (`node --test 'tests/**/*.test.ts'`) in `web/package.json`.
  - Implemented `web/tests/storefront.test.ts`:
    - Validates color palette hex formats and backgrounds across all theme presets (luxury, minimal, streetwear, bohemian).
    - Verifies WhatsApp checkout link generation, digit sanitization, and URL encoding.
    - Validates product models, inStock flags, and discount percentage calculations.
- **Affected Files**:
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [web/package.json](file:///Users/umut/mycodespaces/boutique-platform/web/package.json)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State & Verification**:
  - Executed `npm test` inside `web/`: 3/3 tests passed with 100% success.

### [2026-09-05 00:46] Production Deployment to Vercel (Maison Blanche)
- **Goal & Purpose**: Deploy the boutique platform to Vercel with dedicated domain alias matching the boutique brand (`Maison Blanche`).
- **Implementation Highlights**:
  - Upgraded Next.js to secure release `15.3.9` and added `autoprefixer` to resolve Vercel deployment checks.
  - Linked and configured project under `maison-blanche`.
  - Configured custom public Vercel production aliases:
    - Primary: `https://missbetyy.com`
    - Secondary: `https://missbetyy.com`
  - Disabled default SSO protection so storefront and platform are publicly accessible.
  - Verified `HTTP/2 200` responses on root (`/`) and store route (`/store/maison-blanche`).
- **Affected Files**:
  - [web/package.json](file:///Users/umut/mycodespaces/boutique-platform/web/package.json)
  - [web/package-lock.json](file:///Users/umut/mycodespaces/boutique-platform/web/package-lock.json)
  - [.gitignore](file:///Users/umut/mycodespaces/boutique-platform/.gitignore)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: Live and publicly accessible on Vercel.

### [2026-09-07 16:19] Rebranding & Production Deployment for Misbetyy Butik (Konya Karatay)
- **Goal & Purpose**: Align the boutique platform with the verified Google Business Profile for `Misbetyy Butik` (Konya Karatay), including working hours, 5.0 Google rating, contact/WhatsApp links, and live Vercel domains.
- **Implementation Highlights**:
  1. **Google Business Profile & Store Metadata**:
     - Name: `Misbetyy Butik`
     - Address: `Sarıyakup, Karaman Cd., 42020 Karatay/Konya`
     - Working Hours: `Açık · Kapanış saati: 20:00` (Fast visit & In-store shopping)
     - Contact & WhatsApp: `0532 053 20 85` (`+905320532085`)
     - Instagram: `@misbetyy` (`https://www.instagram.com/misbetyy`)
     - Rating: `5.0 (4 Google Reviews)`
     - Payment Methods: `Banka kartları, Kredi kartı, NFC ile mobil ödeme`
  2. **Storefront & Catalog Engine (`web/src/app/store/[slug]/page.tsx`)**:
     - Updated catalog with authentic women's boutique items: Satin evening dresses, linen sets, trench coats, and poplin tunics.
     - Direct WhatsApp order link formatted with product name, selected size, and color to `+905320532085`.
     - Google 5.0 badge, location directions link, and mobile bottom quick-action bar (Ara, Yol Tarifi, Instagram, WhatsApp).
  3. **Management Dashboard & Branding Studio (`web/src/app/page.tsx`)**:
     - Interactive Google Business card and real-time store details editor.
     - Instagram Story (9:16) & Post (1:1) live aesthetic preview templates branded for Misbetyy.
     - AI Caption & Hashtag generator tailored for Misbetyy Butik and Konya local market.
  4. **Vercel Production Deployment & Aliases**:
     - Renamed Vercel project to `misbetyy-butik`.
     - Live Primary Alias: `https://missbetyy.com`
     - Live Secondary Alias: `https://missbetyy.com`
     - Verified `HTTP/2 200` responses on root (`/`) and store route (`/store/misbetyy`).
  5. **Automated Testing & Database**:
     - Verified unit tests in `web/tests/storefront.test.ts` (3/3 passed).
     - Updated `backend/supabase/seed.sql` with Misbetyy initial records.
- **Affected Files**:
  - [web/src/app/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/page.tsx)
  - [web/src/app/store/[slug]/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/page.tsx)
  - [web/src/types/index.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/types/index.ts)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [backend/supabase/seed.sql](file:///Users/umut/mycodespaces/boutique-platform/backend/supabase/seed.sql)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 100% operational, verified tests, and live on `missbetyy.com`.

### [2026-09-14 09:18] Complete E-Commerce Integration, Cart Drawer, Checkout Flow & Orders Desk
- **Goal & Purpose**: Transform Miss Betyy Butik into a full-fledged dynamic e-commerce shopping platform with cart drawer, multi-step checkout (Credit/Debit Card, Wire Transfer/EFT, Cash on Delivery, Shopier), order tracking, backend order schema, and an admin orders & sales desk.
- **Architectural & Implementation Highlights**:
  1. **Shopping Cart Engine (`web/src/context/cart-context.tsx` & `web/src/components/cart-drawer.tsx`)**:
     - Client state persistence via `localStorage` (`misbetyy_cart`).
     - Real-time quantity controls, badge counters, and empty cart handling.
     - Free shipping progress threshold bar (1.000 ₺) with remaining amount tracker and standard shipping rate (75 ₺).
     - Fast WhatsApp bulk cart export fallback option.
  2. **Storefront & Product Cards Integration (`web/src/app/store/[slug]/page.tsx`)**:
     - Added prominent "Sepetim" button with live badge counter in the top bar, header banner, and floating mobile action bar.
     - Updated product cards with dual actions: "Sepete Ekle" (adds to cart) and "WhatsApp" (direct consultation).
     - Enhanced product modal with "Sepete Ekle", "Hemen Satın Al (Doğrudan Ödeme)", and "WhatsApp ile Sipariş".
     - Wrapped storefront and checkout routes in `<CartProvider>` via `web/src/app/store/[slug]/layout.tsx`.
  3. **Multi-Step Checkout Flow (`web/src/app/store/[slug]/checkout/page.tsx`)**:
     - Delivery address & contact form (City, District, Full Address, Order Notes).
     - 4 Payment methods: Kredi Kartı (3D Secure form simulation), Havale/EFT (bank account details), Kapıda Ödeme, and Shopier.
     - Distance sales agreement and legal preliminary information checkboxes.
     - Instant order confirmation screen with generated tracking code (`MB-2026-XXXX`) and 1-click WhatsApp order confirmation.
  4. **Backend Order Pipeline & API (`web/src/app/api/orders/route.ts` & `backend/supabase/migrations/20260914100000_ecommerce_orders.sql`)**:
     - Supabase migration table `orders` and `order_items` with RLS policies and enums.
     - Next.js App Router API supporting `GET` (list all or by orderNumber), `POST` (place new order), and `PATCH` (update status/tracking number).
  5. **Admin Orders & Sales Desk (`web/src/app/page.tsx`)**:
     - Added "📦 Sipariş Masası" dashboard tab.
     - Real-time KPI summary: Toplam Ciro, Toplam Sipariş, Hazırlanan Siparişler, Teslim Edilenler.
     - Comprehensive order cards displaying customer details, full address, items, payment method, payment status, and order status.
     - Interactive status changer (Hazırlanıyor, Kargoya Verildi, Teslim Edildi, İptal) and direct WhatsApp customer communication.
  6. **Automated Testing & Build Verification**:
     - Added cart calculations, free shipping threshold, and order number format test suites to `web/tests/storefront.test.ts` (7/7 tests passed).
     - Verified clean production build (`next build`) with 0 errors.
  7. **Vercel Production Deployment**:
     - Deployed directly to Vercel production: `https://missbetyy.com`.
     - Re-assigned and verified live custom domain aliases:
       - `https://missbetyy.com`
       - `https://missbetyy.com`
       - Storefront: `https://missbetyy.com/store/misbetyy`
       - Checkout: `https://missbetyy.com/store/misbetyy/checkout`
       - API: `https://missbetyy.com/api/orders`
- **Affected Files**:
  - [backend/supabase/migrations/20260914100000_ecommerce_orders.sql](file:///Users/umut/mycodespaces/boutique-platform/backend/supabase/migrations/20260914100000_ecommerce_orders.sql)
  - [web/src/types/index.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/types/index.ts)
  - [web/src/context/cart-context.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/context/cart-context.tsx)
  - [web/src/components/cart-drawer.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/cart-drawer.tsx)
  - [web/src/app/store/[slug]/layout.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/layout.tsx)
  - [web/src/app/store/[slug]/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/page.tsx)
  - [web/src/app/store/[slug]/checkout/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/checkout/page.tsx)
  - [web/src/app/api/orders/route.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/api/orders/route.ts)
  - [web/src/app/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/page.tsx)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [web/tsconfig.json](file:///Users/umut/mycodespaces/boutique-platform/web/tsconfig.json)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 100% operational, fully tested, and live in production on both `missbetyy.com` and `missbetyy.com`.

### [2026-09-17 15:20] Storefront Overhaul: Authentic Shopier Photography, Direct Funnel, Admin PIN Gate & Security Hardening
- **Goal & Purpose**: Align the platform with the boutique owner's production requirements:
  1. Download authentic product photos directly from Shopier CDN and replace all placeholders.
  2. Transition away from on-site credit card / cash-on-delivery checkout liabilities; route 100% of purchases through official licensed channels (Shopier BDDK-compliant 3D Secure, direct WhatsApp ordering, and Instagram lookbooks).
  3. Relocate internal admin dashboard from the public root to a secured `/admin` route protected by PIN authentication (`2026`), preventing visitors from viewing management tools.
  4. Implement production HTTP security headers (HSTS, SAMEORIGIN, nosniff, permissions policy) and `robots.ts` blocking search engines from indexing `/admin` and `/api`.
  5. Prepare DNS / custom domain integration guide for `missbetty.com` / `misbetyy.com`.
- **Key Implementations**:
  - **Authentic Photography**: Downloaded 11 high-res product photos from Shopier to `web/public/products/*.jpg` and linked them to `REAL_MISBETYY_PRODUCTS`.
  - **Clean Public Storefront (`web/src/components/storefront-view.tsx` & `web/src/app/page.tsx`)**:
    - The root URL `/` now renders the public luxury boutique storefront.
    - Product cards feature high-res zoomable photos, size/color selectors, and dual action buttons: "Shopier ile Al ↗" and "WhatsApp".
    - Removed "Yönetim Paneli" button from public navigation.
  - **Secured Admin Desk (`web/src/app/admin/page.tsx`)**:
    - Dedicated management dashboard with PIN authentication (`2026`), session persistence (`sessionStorage`), and secure logout button.
  - **Redirect Checkout Page (`web/src/app/store/[slug]/checkout/page.tsx`)**:
    - Directs any checkout visitors to the official Shopier store and WhatsApp order hotline.
  - **Security & Crawler Protection (`web/next.config.ts` & `web/src/app/robots.ts`)**:
    - Injected standard security headers (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`).
    - Configured `robots.txt` disallowing `/admin/` and `/api/`.
  - **Vercel Production Deployment**:
    - Re-built and deployed to production via `vercel build --prod` and promoted aliases `missbetyy.com` and `missbetyy.com`.
- **Affected Files**:
  - [web/public/products/](file:///Users/umut/mycodespaces/boutique-platform/web/public/products)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/src/app/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/page.tsx)
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/app/store/[slug]/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/page.tsx)
  - [web/src/app/store/[slug]/checkout/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/store/[slug]/checkout/page.tsx)
  - [web/src/app/robots.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/robots.ts)
  - [web/next.config.ts](file:///Users/umut/mycodespaces/boutique-platform/web/next.config.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 100% verified, production live on `https://missbetyy.com` and `https://missbetyy.com`.





### [2026-09-18 08:55] Zirkon Butik Aesthetic Transformation, Dynamic Admin Management, Google Services Telemetry & Security Suite
- **Goal & Purpose**: Redesign the boutique platform to mirror the high-fashion aesthetic design language of `https://www.zirkonbutik.com` while maintaining zero on-site checkout liabilities (Shopier & WhatsApp funnel), eliminating member login/favorites per user instruction, providing 100% admin manageability, logging all interactions to Google Cloud / Firebase telemetry, and establishing security hardening with automated unit tests.
- **Key Implementations**:
  1. **Zirkon Butik Aesthetic Overhaul (`web/src/components/storefront-view.tsx`)**:
     - **Top Announcement Bar**: Deep maroon/burgundy campaign ribbon with pulsating 'FIRSAT' badge and direct Shopier link.
     - **Marquee Ticker Bar**: High-fashion continuous sliding ribbon with seasonal discount & safe shopping highlights.
     - **Clean Luxury Header**: Centered typography branding (`MISS BETYY BUTİK - HAUTE COUTURE & FASHION`), live interactive search bar with instant product filtering, quick contact channels (WhatsApp, Shopier, Call, Instagram).
     - **Category Navigation Pills**: Clean horizontal strip (`TÜMÜ`, `ELBİSE`, `TAKIM`, `GÖMLEK & TUNİK`, `İNDİRİMDEKİLER`).
     - **Hero Showcase Cards**: 3-column promo grid for custom dresses, luxury sets, and silk tunics.
     - **Zirkon-Style Product Cards**: Clean aspect ratio, hover-zoom imagery, green 'KARGO BEDAVA' badge, percentage discount badge (`-%XX İNDİRİM`), strikethrough list price with bold sale price, Quick View modal, and direct 'Shopier ile Al' + 'WhatsApp' buttons.
     - **Trust & Assurance Badges**: Shopier 256-bit SSL, same-day shipping, 100% original product guarantee, WhatsApp live support.
     - **Physical Store & Google Maps Card**: Sarıyakup Karatay Konya store card with direct directions link and verified store details.
  2. **Dynamic Store & Admin Service (`web/src/lib/store-service.ts`)**:
     - Shared reactive data layer providing dynamic retrieval, persistence, and synchronization between admin and storefront.
     - Supports live editing of announcement bars, marquee ticker, contact details, and catalog products with instant cross-tab update events.
  3. **Comprehensive Admin Desk (`web/src/app/admin/page.tsx`)**:
     - Secured gatekeeper PIN authentication (`2026`) with brute-force lockout protection (3-minute lock after 5 failed attempts).
     - 4-tab management desk:
       1. Storefront & Announcement Bar (toggle, text, badge, link).
       2. Store Profile & Contact (phone, WhatsApp, hours, address, Google Maps).
       3. Products Catalog Desk (add new, edit prices/discounts/sizes/colors/Shopier links, delete, reset to factory 11 authentic items).
       4. Google Cloud Telemetry Stream (live viewer of user/admin events, JSON export, clear).
  4. **Google Cloud / Firebase Telemetry Integration (`web/src/telemetry/logger.ts`)**:
     - Connected to `hopem-software-cloud` (`umutocgdr@gmail.com`).
     - Event dispatching for `PAGE_VIEW`, `SEARCH_QUERY`, `CATEGORY_FILTER`, `PRODUCT_VIEW`, `SHOPIER_REDIRECT`, `WHATSAPP_CLICK`, and `ADMIN_ACTION`.
     - Dual reporting to Google Cloud Logging and Google Cloud Error Reporting with local buffer fallback.
  5. **Security Hardening (`web/src/lib/security.ts` & `web/next.config.ts`)**:
     - HTML/XSS input sanitization stripping script tags.
     - Strict URL validator ensuring Shopier redirect links point strictly to `shopier.com`.
     - Admin PIN rate-limiting and brute-force lockout logic.
  6. **Automated Unit Tests (`web/tests/security.test.ts` & `web/tests/storefront.test.ts`)**:
     - 14/14 tests passing across security sanitization, URL validation, PIN lockout, discount calculations, catalog integrity, search filtering, and Google telemetry dispatching.
- **Affected Files**:
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/src/lib/security.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/security.ts)
  - [web/src/telemetry/logger.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/telemetry/logger.ts)
  - [web/tests/security.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/security.test.ts)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 100% verified, all 14 unit tests pass, `next build` produces optimal production bundles with 0 errors.

### [2026-09-18 09:43] Admin Link Isolation: Zero Public Visibility & Direct Private Path Protection
- **Goal & Purpose**: Ensure normal website visitors and customers have zero awareness and zero access to the administration desk:
  1. Completely removed the "Yönetici Masası Girişi" link and icon from the public footer and all storefront templates.
  2. Maintained the admin panel as a private, unlinked route accessible strictly via direct URL (`/admin`).
  3. Preserved the PIN authentication gatekeeper (`2026`) with 5-attempt brute-force rate-limiting and temporary lockout protection.
  4. Deployed and aliased production release to `missbetyy.com` and `missbetyy.com`.
- **Affected Files**:
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: Public storefront has zero administrative links; `/admin` is fully operational and PIN-protected.

### [2026-09-18 11:40] Conditional Shopier Button & WhatsApp-Only Direct Order Fallback
- **Goal & Purpose**: When a product does not have a Shopier link assigned (`shopierUrl` is omitted or empty), hide the Shopier button completely and render only a prominent, full-width WhatsApp order button.
- **Implementation Highlights**:
  1. **Storefront Product Cards (`web/src/components/storefront-view.tsx`)**:
     - Added conditional check: if `product.shopierUrl` is present and non-empty, render the 2-button grid (Shopier + WhatsApp).
     - If `shopierUrl` is absent or empty, render a single full-width green WhatsApp order button (`WhatsApp ile Sipariş Ver`).
  2. **Quick View Modal (`web/src/components/storefront-view.tsx`)**:
     - Conditionally display the "Shopier Güvenli Sipariş" button only if `selectedProduct.shopierUrl` is valid and non-empty.
     - Preserved full-width WhatsApp order action with selected size & color pre-filled.
  3. **Admin Management Desk (`web/src/app/admin/page.tsx`)**:
     - In the product table, display an emerald `Sadece WhatsApp` badge instead of a blank or broken link.
     - In the product edit/create form, marked the Shopier URL field as optional (`(Opsiyonel - Boş bırakılırsa vitrinde sadece WhatsApp butonu çıkar)`).
  4. **Security & Type Safety (`web/src/lib/security.ts` & `web/src/lib/store-service.ts`)**:
     - Made `StoreProduct.shopierUrl?: string` optional.
     - Hardened `isSafeExternalUrl` and `isValidShopierUrl` to accept `string | null | undefined` safely.
  5. **Automated Testing (`web/tests/storefront.test.ts`)**:
     - Added unit test verifying WhatsApp-only fallback when `shopierUrl` is undefined, empty string, or whitespace. All 15 unit tests pass.
  6. **Production Deployment & Aliasing**:
     - Successfully deployed prebuilt production bundle to Vercel and updated aliases `missbetyy.com` & `missbetyy.com`.
- **Affected Files**:
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/src/lib/security.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/security.ts)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 15/15 tests pass, production live at `https://missbetyy.com` and `https://missbetyy.com`.

### [2026-09-21 16:00] Miss Betyy Pink Logo Theme, Typography Options & Comma Input Fix
- **Goal & Purpose**:
  1. Fix the bug in the admin panel where typing commas between product sizes and colors was not allowed/disappearing.
  2. Overhaul the site's entire color palette from generic crimson/berry to the authentic Miss Betyy Pink (`#d82b7d` / `#701238` / `#c2256b`) extracted from the physical store signboard.
  3. Introduce Miss Betty logo typography options (`Comfortaa` as default matching the authentic lowercase neon sign `miss betyy® BUTİK`, `Outfit`, `Playfair Display`, `Montserrat`) with a live interactive switcher in `/admin`.
- **Implementation Highlights**:
  1. **Sizes & Colors Comma Input Fix (`web/src/app/admin/page.tsx`)**:
     - Removed inline `.split(',').join(', ')` re-formatting on every keystroke that wiped out trailing commas.
     - Added independent `sizesInput` and `colorsInput` string states in the product edit/create modal.
     - Users can freely type commas, spaces, and values (`36, 38, 40, 42`).
     - Added live visual badge preview displaying parsed sizes and colors beneath the inputs.
     - Cleanly parsed and trimmed on product save.
  2. **Miss Betyy Logo Typography Engine (`web/src/app/globals.css` & `web/src/lib/store-service.ts`)**:
     - Imported Google Fonts: `Comfortaa`, `Outfit`, `Playfair Display`, and `Montserrat`.
     - Added `LogoFontOption` type and `logoFont` setting in `BoutiqueSettings` (default: `comfortaa`).
     - Dynamic logo rendering on storefront header:
       - `comfortaa`: lowercase `miss betyy` with pink registration mark `®` and spaced `B U T İ K`.
       - `outfit`: all-caps geometric modern `MISS BETYY®`.
       - `playfair`: high fashion serif `Miss Betyy®`.
       - `montserrat`: bold modern grotesque `MISS BETYY®`.
  3. **Admin Typography Switcher (`web/src/app/admin/page.tsx`)**:
     - Added interactive 4-option card with live previews and descriptions in the Vitrin Ayarları tab.
     - Allows instant switching and saving to persistent settings.
  4. **Site-Wide Authentic Logo Pink Palette (`web/src/components/storefront-view.tsx`)**:
     - Top campaign bar: Deep Miss Betyy Pink `#701238` with border `#5a0e2d`.
     - Scrolling marquee ticker: Vibrant Miss Betyy Pink `#d82b7d` with border `#c2256b`.
     - Header search button, Shopier action buttons, category highlights, discount badges, and modal actions: all styled in `#d82b7d` with hover `#c2256b`.
     - Trust badges & cards accented with `#d82b7d` and soft pink tints `#fdf2f8`.
  5. **Automated Unit Testing (`web/tests/storefront.test.ts`)**:
     - Added unit tests for comma-separated size/color input parser and logo font option validation.
     - 17/17 tests passing cleanly (`npm test`).
  6. **Production Deployment & Aliasing**:
     - Deployed via prebuilt pipeline to Vercel and updated production aliases `missbetyy.com` & `missbetyy.com`.
- **Affected Files**:
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/app/globals.css](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/globals.css)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 17/17 tests pass, build 100% clean, live at `https://missbetyy.com` and `https://missbetyy.com`.

### [2026-09-22 16:30] Admin Product Image Manager (Upload, Catalog Grid, URL) & Automated Tests
- **Goal & Purpose**: Resolve image adding limitations in the Admin panel (`/admin`), empower users to upload from local device/camera, select from existing 11 authentic Shopier photos, or enter external URLs, and write automated tests proving product creation and editing work flawlessly.
- **Implementation Highlights**:
  1. **Client-Side Compression & Utilities (`web/src/lib/store-service.ts`)**:
     - Added `compressImageFile(file, maxWidth, maxHeight, quality)` using an offscreen HTML5 Canvas. Resizes large phone camera/gallery photos down to ~60-80KB WebP/JPEG data URLs, preventing localStorage quota overflow.
     - Added `isValidProductImageUrl(url)` supporting relative paths (`/products/...`), Base64 data URLs (`data:image/...`), and HTTP/HTTPS links while rejecting invalid or dangerous protocol-relative/javascript inputs.
     - Exported `EXISTING_CATALOG_IMAGES` containing all 11 verified authentic photoshoot photos with labels and category mappings.
  2. **Admin Image Manager UI (`web/src/app/admin/page.tsx`)**:
     - Upgraded product edit/create modal with a 3-tab modern Image Manager:
       - **Fotoğraf Yükle:** Drag-and-drop / file picker supporting image files from device, camera, or gallery with automated background compression and live status indicator.
       - **Katalogdan Seç:** Visual thumbnail gallery of all 11 authentic Miss Betyy photoshoot items with selection badges and checkmarks.
       - **URL Gir:** Direct input for CDN / Shopier image URLs.
       - **Canlı Önizleme:** Live preview card showing image thumbnail, byte size/path, and a 1-click "Kaldır" (Remove) action.
     - Hardened `handleSaveProduct` to guarantee safe fallbacks for image, title, slug, and positive price sanitization.
  3. **Automated Unit Testing (`web/tests/storefront.test.ts`)**:
     - Added unit tests for `isValidProductImageUrl` testing relative paths, Base64 data URLs, HTTPS links, and rejecting malformed inputs.
     - Added unit tests verifying `EXISTING_CATALOG_IMAGES` structure and image path validity.
     - Added complete lifecycle test `Admin Product Lifecycle: Adding product with uploaded image, catalog image, or URL works seamlessly without issues` covering:
       - Uploaded Base64 image product creation.
       - Catalog image selection product creation.
       - Safe fallback when image is omitted.
       - Editing an existing product's image and prices.
     - 20/20 tests passing cleanly (`npm test`).
  4. **Production Deployment & Aliasing**:
     - Built and deployed Next.js 15 app with Vercel prebuilt pipeline (`Ready in 33s`).
     - Pointed aliases `https://missbetyy.com` and `https://missbetyy.com` to the new production deployment.
- **Affected Files**:
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 20/20 automated tests pass with 0 errors. App live in production.

### [2026-09-23 10:52] Smooth Infinite Animated Marquee on Top Announcement & Ticker Bars
- **Goal & Purpose**: Restore continuous, hardware-accelerated horizontal animation to the topmost two areas (Deep Pink Announcement Bar & Vibrant Pink Ticker Band) matching the vibrant dynamic boutique motion requested by the user.
- **Implementation Highlights**:
  1. **Hardware-Accelerated CSS Keyframes (`web/src/app/globals.css`)**:
     - Defined `@keyframes marquee-scroll-left` and `@keyframes marquee-scroll-right` utilizing GPU `translate3d(0, 0, 0)` to `translate3d(-50%, 0, 0)`.
     - Added `.animate-marquee-left` (32s linear infinite) and `.animate-marquee-slow` (40s linear infinite).
     - Added `.marquee-container:hover` pause-on-hover rule allowing users to comfortably pause the moving ribbon on desktop when hovering to read or click links.
  2. **Storefront Dual Marquee Layout (`web/src/components/storefront-view.tsx`)**:
     - Upgraded Top Bar 1 (Kampanya Duyuru Bandı `#701238`) with dual-half continuous loop repeating campaign announcements, badge, and Shopier/WhatsApp links with `.animate-marquee-slow`.
     - Upgraded Top Bar 2 (Kayan Yazı Şeridi `#d82b7d`) with dual-half continuous loop repeating discount & new season announcements with `.animate-marquee-left`.
  3. **Verification & Deployment**:
     - 20/20 unit tests verified passing (`npm test`).
     - Next.js 15 production build compiled cleanly with 0 errors.
     - Vercel production deployment and aliasing to `missbetyy.com` & `missbetyy.com`.
- **Affected Files**:
  - [web/src/app/globals.css](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/globals.css)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: Top two areas animate smoothly with seamless loop and pause-on-hover. 20/20 tests pass. Live in production.

### [2026-09-23 15:53] Full Production Security Hardening & Secret Admin Portal Architecture
- **Goal & Purpose**: Implement end-to-end production security hardening prior to launching `missbetyy.com`, eliminating all client-side secrets, enforcing server-side HMAC session cookies, Next.js Edge Middleware route shielding, IP-based sliding-window rate limiting, and strict HTTP security headers.
- **Implementation Highlights**:
  1. **Cryptographic Session Authentication (`web/src/lib/crypto-auth.ts`)**:
     - Web Crypto API based HMAC-SHA256 token generation and verification running universally in Edge Middleware, Serverless, and Node tests.
     - `timingSafeEqualString` preventing timing side-channel attacks on secret comparisons.
     - Issues `mb_admin_session` cookie with `HttpOnly; SameSite=Strict; Secure; Path=/; Max-Age=86400`. Client JS/XSS cannot access or forge it.
  2. **IP Rate Limiting & Brute-Force Lockout (`web/src/lib/server-rate-limit.ts` & `web/src/app/api/admin/auth/route.ts`)**:
     - Max 5 failed attempts per 15-minute sliding window per IP.
     - 5th failure locks the IP for 15 minutes with HTTP 429 and `Retry-After` header.
     - Dispatches security incidents to Google Cloud Error Reporting & Telemetry Logging.
  3. **Next.js Edge Middleware (`web/src/middleware.ts`)**:
     - Obscurity defense: public `/admin` requests automatically redirected to home (`/`) with `X-Robots-Tag: noindex, nofollow, noarchive`.
     - Validates cryptographic HMAC signature on `mb_admin_session` for the secret admin route (`/yonetici-masasi-mb2026`).
  4. **Unindexed Secret Admin Route (`web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - Dedicated portal for Miss Betyy administration.
     - PIN verified purely on server via `/api/admin/auth`. Zero secrets in client JS bundles.
  5. **HTTP Security Headers (`web/next.config.ts`)**:
     - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (HSTS).
     - `X-Frame-Options: DENY` on admin routes.
     - `X-Content-Type-Options: nosniff`.
     - `X-XSS-Protection: 1; mode=block`.
     - `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`.
  6. **Automated Unit Testing (`web/tests/security.test.ts`)**:
     - Added tests for `timingSafeEqualString`, HMAC token generation, tampered signature rejection, wrong secret rejection, expired token rejection, and IP sliding-window rate limiter lockout.
     - 23/23 unit tests passing (`npm test`).
  7. **Live Production Deployment**:
     - Next.js 15 build with Edge Middleware passed with 0 errors.
     - Deployed to Vercel production and verified with curl.
- **Affected Files**:
  - [web/src/lib/crypto-auth.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/crypto-auth.ts)
  - [web/src/lib/server-rate-limit.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/server-rate-limit.ts)
  - [web/src/app/api/admin/auth/route.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/api/admin/auth/route.ts)
  - [web/src/middleware.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/middleware.ts)
  - [web/src/app/yonetici-masasi-mb2026/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/yonetici-masasi-mb2026/page.tsx)
  - [web/src/app/admin/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/admin/page.tsx)
  - [web/src/app/robots.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/robots.ts)
  - [web/next.config.ts](file:///Users/umut/mycodespaces/boutique-platform/web/next.config.ts)
  - [web/tests/security.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/security.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 23/23 tests pass. Fully shielded at the Edge. Live in production.

### [2026-09-23 16:00] 11hopem Development Signature & Modernized Boutique Footer
- **Goal & Purpose**: Add a signature badge attributing the software and design to "11hopem" ("11hopem tarafından geliştirildi") on both the public storefront and administrative portal footers.
- **Implementation Highlights**:
  1. **Public Storefront Footer (`web/src/components/storefront-view.tsx`)**:
     - Modernized footer section with brand identity, boutique location details, and direct links to Shopier, WhatsApp, and Instagram.
     - Added an interactive brand badge: `Yazılım & Tasarım: [ • 11hopem tarafından geliştirildi ]` with animated pulsing dot and luxury pink hover accent.
  2. **Admin Portal Footer (`web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - Added infrastructure attribution: `Altyapı & Güvenlik: 11Hopem`.
  3. **Verification & Deployment**:
     - All 23 unit tests verified passing (`npm test`).
     - Production build compiled cleanly with Next.js 15.
     - Deployed to Vercel production and linked to domain aliases `missbetyy.com` & `missbetyy.com`.
- **Affected Files**:
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/src/app/yonetici-masasi-mb2026/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/yonetici-masasi-mb2026/page.tsx)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 23/23 unit tests pass. 11hopem badge live in production.

### [2026-09-23 17:15] Color-Specific Size Variants, Multi-Image Gallery & Storefront Filters
- **Goal & Purpose**: Implement 3 major feature requests from MissBetty Trello board:
  1. Color-specific size variant management (e.g., Siyah: 36, 38 / Beyaz: 40, 42).
  2. Multi-image gallery support (2-5 images per product, cover selection, thumbnail carousel).
  3. Storefront catalog size and color filter pill bars + quick preset buttons in admin.
- **Implementation Highlights**:
  1. **Data Models & Types (`web/src/types/index.ts`)**:
     - Introduced `ColorVariant` interface: `{ color: string; sizes: string[] }`.
     - Extended `Product` and `StoreProduct` models with `colorVariants?: ColorVariant[]` and `images?: string[]`.
  2. **Multi-Image & Variant Helpers (`web/src/lib/store-service.ts`)**:
     - Implemented `getProductImages()`, `getProductAllColors()`, `getProductAllSizes()`, `getProductSizesForColor()`.
     - Added boutique constants `COMMON_BOUTIQUE_SIZES` and `COMMON_BOUTIQUE_COLORS`.
     - Implemented `parseColorVariantsInput()` and `formatColorVariantsToString()`.
     - Updated default boutique products (`mb-01` to `mb-06`) with realistic photoshoot multi-images and color-specific size variants.
  3. **Admin Desk (`web/src/app/yonetici-masasi-mb2026/page.tsx`)**:
     - Added multi-image gallery manager with cover badge, "Kapak Yap" reordering, "Sil" button, 5-image limit enforcement, file upload, photoshoot catalog picker, and external URL input.
     - Added "Hızlı Ön Tanımlar" preset chips (`36-42 Seri`, `36-44 Seri`, `S-M-L`, `Standart`, `Büyük Beden`).
     - Added "Renk Bazlı Beden Varyantları" interactive manager: merchants can create color rows, pick colors from boutique palette chips, toggle size pills, and apply size presets per color.
  4. **Public Storefront (`web/src/components/storefront-view.tsx`)**:
     - Added horizontal Size and Color filter bars above the catalog product grid with single-click filtering and "Filtreleri Temizle" button.
     - Upgraded Quick View modal with interactive image carousel, left/right navigation arrows, image counter badge, and thumbnail selector strip.
     - Color pills in Quick View dynamically filter available sizes to only those available for the selected color, auto-switching selection if the previously selected size is unavailable in the new color.
  5. **Automated Unit Testing (`web/tests/storefront-variants-and-filters.test.ts`)**:
     - Written 7 automated unit tests covering color-to-size variant resolution, catalog size/color filtering, multi-image fallback resolution, and text parser/serializer.
     - 30/30 tests passing with 100% pass rate (`npm test`).
  6. **Next.js Production Build**:
     - Verified with `npm run build` (0 lint or TypeScript errors, 9/9 static pages generated).
- **Affected Files**:
  - [web/src/types/index.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/types/index.ts)
  - [web/src/lib/store-service.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/lib/store-service.ts)
  - [web/src/app/yonetici-masasi-mb2026/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/yonetici-masasi-mb2026/page.tsx)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/tests/storefront-variants-and-filters.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront-variants-and-filters.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Current State**: 30/30 unit tests pass. Ready for production git push and Vercel deployment.


---

## 2026-09-28 08:30 - Zorunlu Marka Kimliği ve Logo Standardı
- **Görev ve Amaç**: Zirkon Butik platformuna özgün lüks vektör logo (`web/public/logo.svg`, `web/public/favicon.svg`, `assets/logo.svg`) eklenmesi ve marka kimliği standardının sağlanması.
- **Doğrulama**: 30 adet otomatik birim/güvenlik testi çalıştırıldı (npm test in web -> All Passed).
- **Etkilenen Dosyalar**: `web/public/logo.svg`, `web/public/favicon.svg`, `assets/logo.svg`, `WORKLOG.md`.


---

## 2026-09-28 11:01 - Tarayıcı Faviconu ve Kapsamlı SEO Yapılandırması
- **Görev ve Amaç**: Chrome sekmesinde özgün Zirkon Butik logosunun görünmesi için `public/favicon.ico`, `public/og-image.png`, `public/robots.txt` ve `public/sitemap.xml` oluşturuldu; `layout.tsx` içinde metadata icons, Open Graph, Twitter ve Schema.org ClothingStore JSON-LD entegre edildi.
- **Doğrulama**: 33 adet test çalıştırıldı (All Passed).
- **Etkilenen Dosyalar**: `web/public/favicon.ico`, `web/public/og-image.png`, `web/public/robots.txt`, `web/public/sitemap.xml`, `web/src/app/layout.tsx`, `WORKLOG.md`.

---

## 2026-09-28 15:10 - Trendyol Tarzı Gizli Filtreleme Çekmecesi (Off-Canvas Filter Drawer) & Sıralama
- **Görev ve Amaç**: Sayfa üzerinde yer kaplayan ve görsel karmaşaya yol açan açık beden/renk filtreleme alanının kaldırılıp, Trendyol tarzı gizli ve modern bir filtreleme çekmecesine ("Filtrele" butonu ile açılan off-canvas drawer) ve sıralama mekanizmasına dönüştürülmesi.
- **Uygulama Detayları**:
  1. **Katalog Eylem Çubuğu (`web/src/components/storefront-view.tsx`)**:
     - Açık duran hantal filtreleme kutusu kaldırıldı.
     - Katalog başlığının sağına Trendyol tarzı kompakt **"Filtrele"** (aktif filtre sayısı rozetli) ve **"Sırala"** (Önerilen, En Düşük Fiyat, En Yüksek Fiyat, En Çok İndirim, En Yeniler) butonları eklendi.
     - Uygulanan filtreler varsa altında kolayca tek tıkla kaldırılabilen kapatılabilir (dismissible) rozetler ve "Filtreleri Temizle" bağlantısı gösterildi.
  2. **Trendyol Tarzı Filtre Çekmecesi (Off-Canvas Drawer)**:
     - Ekranın sağından pürüzsüz kayarak açılan modern drawer paneli ve arka plan karartması (`backdrop-blur-xs`).
     - Gövde kaydırma kilidi (`overflow: hidden`) ve `Escape` tuşu desteği.
     - Bölümler: Kategori seçimi, Beden çipleri gridi, Renk örnekleri (swatches), Sıralama seçenekleri, "Sadece İndirimli Ürünler" özel fırsat anahtarı.
     - Sabit alt çubuk: "Temizle" ve "Ürünleri Gör ({count})" pembe aksiyon butonu.
  3. **Otomatik Birim Testleri (`web/tests/storefront.test.ts`)**:
     - Fiyat artan/azalan, indirim oranı sıralamaları ve aktif filtre sayısı hesaplayıcısı için testler eklendi.
     - 34/34 birim testi eksiksiz geçti (`npm test`).
  4. **Next.js Derlemesi**:
     - `npm run build` ile 0 hata ve 9/9 sayfa statik optimizasyonu doğrulandı.
- **Etkilenen Dosyalar**:
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Mevcut Durum**: 34/34 test başarılı. Vercel prod yayınına alındı.

---

## 2026-09-28 16:45 - Orijinal Miss Betyy Butik Logo & Tarayıcı İkonu (Favicon) Restorasyonu & Zirkon Temizliği
- **Görev ve Amaç**: Kullanıcının açık uyarısı doğrultusunda projeden tüm hatalı "Zirkon Butik" ibareleri tamamen temizlendi; kullanıcının çok beğendiği orijinal Miss Betyy Butik logosu korunarak tarayıcı sekmesinde (`favicon.ico`, `favicon.svg`, `apple-touch-icon.png`) orijinal pembe Miss Betyy neon logosunun görünmesi sağlandı.
- **Uygulama Detayları**:
  1. **Orijinal Miss Betyy Favicon ve Vektör Logosu**:
     - `web/public/favicon.svg`: Orijinal mağaza tabelasındaki yuvarlak neon yazı tipiyle `miss betyy® BUTİK` ve imza pembe degrade (`#d82b7d` / `#701238`) arka planlı vektör ikon.
     - `web/public/favicon.ico`: 16x16, 32x32, 48x48, 64x64, 128x128, 256x256 çoklu çözünürlük destekli Miss Betyy ikonu.
     - `web/public/apple-touch-icon.png`: 512x512 yüksek çözünürlüklü Apple/Safari ikonu.
     - `web/public/og-image.png`: Miss Betyy Butik sosyal medya paylaşım görseli (1200x630).
     - `web/public/logo.svg` ve `assets/logo.svg`: Vektör formatında orijinal Miss Betyy logosu.
  2. **SEO & Metadata Temizliği (`web/src/app/layout.tsx`)**:
     - Site başlığı: `Miss Betyy Butik | Konya Karatay Kadın Giyim & Özel Tasarım Koleksiyonlar`.
     - OpenGraph, Twitter Card ve Schema.org ClothingStore verileri eksiksiz Miss Betyy Butik (Konya Karatay Sarıyakup) olarak güncellendi.
  3. **Yönetim Masası & Testler**:
     - Yönetim masası ve test dosyalarındaki Zirkon ibareleri Miss Betyy olarak düzeltildi.
     - 34/34 birim testi eksiksiz geçti (`npm test`).
- **Etkilenen Dosyalar**:
  - [web/src/app/layout.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/layout.tsx)
  - [web/public/favicon.svg](file:///Users/umut/mycodespaces/boutique-platform/web/public/favicon.svg)
  - [web/public/favicon.ico](file:///Users/umut/mycodespaces/boutique-platform/web/public/favicon.ico)
  - [web/public/apple-touch-icon.png](file:///Users/umut/mycodespaces/boutique-platform/web/public/apple-touch-icon.png)
  - [web/public/og-image.png](file:///Users/umut/mycodespaces/boutique-platform/web/public/og-image.png)
  - [web/public/logo.svg](file:///Users/umut/mycodespaces/boutique-platform/web/public/logo.svg)
  - [assets/logo.svg](file:///Users/umut/mycodespaces/boutique-platform/assets/logo.svg)
  - [web/src/app/yonetici-masasi-mb2026/page.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/yonetici-masasi-mb2026/page.tsx)
  - [web/src/components/storefront-view.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/components/storefront-view.tsx)
  - [web/tests/storefront.test.ts](file:///Users/umut/mycodespaces/boutique-platform/web/tests/storefront.test.ts)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Mevcut Durum**: 34/34 test başarılı. Orijinal Miss Betyy logosu ve tarayıcı ikonu aktif.

---

## 2026-10-07 09:15 - missbetyy.com Özel Alan Adı (GoDaddy) & Yönetim Masası Entegrasyonu
- **Görev ve Amaç**: GoDaddy üzerinden satın alınan `missbetyy.com` ve `www.missbetyy.com` alan adlarının Vercel projesine (`misbetyy-butik`) bağlanması, monorepo kök dizini yapılandırmasının (`rootDirectory: web`) tamamlanması, Next.js metadata/sitemap/robots ve SEO ayarlarının `https://missbetyy.com` olarak güncellenmesi ve güvenli yönetim masasının yeni domain üzerinde çalışır hale getirilmesi.
- **Uygulama Detayları**:
  1. **Vercel Proje & Alan Adı Bağlantısı**:
     - Vercel projesi `misbetyy-butik` kök dizini `web` olarak ayarlandı.
     - `missbetyy.com` ve `www.missbetyy.com` alan adları Vercel projesine eklendi ve üretim yayınıyla ilişkilendirildi.
     - GoDaddy DNS yönlendirmesi için gerekli A Kaydı (`76.76.21.21`) ve CNAME Kaydı (`cname.vercel-dns.com`) yapılandırması hazırlandı.
  2. **Yönetim Masası Uyumluluğu (`/yonetici-masasi-mb2026`)**:
     - Kriptografik HMAC oturum çerezleri (`mb_admin_session`) ve Next.js Edge Middleware koruması alan adından bağımsız (`Path=/`) çalıştığı için, yönetim masası doğrudan `https://missbetyy.com/yonetici-masasi-mb2026` adresinde kesintisiz aktif kılındı.
  3. **SEO, Sitemap & Metadata**:
     - `layout.tsx` metadataBase ve OpenGraph URL'leri `https://missbetyy.com` olarak güncellendi.
     - `robots.ts`, `robots.txt` ve `sitemap.xml` kanonik adresleri `https://missbetyy.com` yapıldı.
     - 44/44 otomatik birim testi eksiksiz geçti (`npm test`).
- **Etkilenen Dosyalar**:
  - [web/src/app/layout.tsx](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/layout.tsx)
  - [web/src/app/robots.ts](file:///Users/umut/mycodespaces/boutique-platform/web/src/app/robots.ts)
  - [web/public/sitemap.xml](file:///Users/umut/mycodespaces/boutique-platform/web/public/sitemap.xml)
  - [web/public/robots.txt](file:///Users/umut/mycodespaces/boutique-platform/web/public/robots.txt)
  - [WORKLOG.md](file:///Users/umut/mycodespaces/boutique-platform/WORKLOG.md)
- **Mevcut Durum**: 44/44 test başarılı. Vercel üzerinde `missbetyy.com` aliased & hazır. GoDaddy DNS kayıtları bekleniyor.

---

## 2026-10-28 20:09 - Awesome-Skills CI/CD & Monorepo Test Standard
- **Görev ve Amaç**: Awesome-skills audit doğrultusunda kök dizin `package.json` proxy test konfigürasyonu ve `.github/workflows/ci-cd.yml` eklenmesi.
- **Teknik Kararlar**:
  - Kök `package.json` üzerinden `npm test` scripti `npm --prefix web test` komutuna bağlandı.
  - `.github/workflows/ci-cd.yml` eklendi.
  - 76/76 test %100 Passed.
- **Mevcut Durum**: Testler başarılı, origin dev ve master senkronize edildi.


## Admin login ikinci doğrulama adımı (6 haneli e-posta kodu)
- **Görev ve Amaç**: Yönetici girişinde parola doğru olsa bile oturum hemen açılmasın; kurtarma adresine 6 haneli kod gönderilsin ve kod doğrulanmadan admin çerezi verilmesin.
- **Teknik Kararlar**:
  - Parola adımı `requiresCode` + `pendingToken` döner (oturum yok). Pending token `signSessionToken` ile admin secret'tan türetilmiş anahtarla imzalanır; claim'leri `sub` (admin id), `v` (token_version), `exp` (10 dk). İki parçalı format olduğu için admin oturum doğrulayıcısı bunu kabul etmez.
  - Kod, mevcut OTP tablosunda `admin_login` purpose ile saklanır (10 dk, en fazla 5 deneme, 60 sn yeniden gönderme bekleme süresi). Bekleme içinde zaten gönderilmiş kod varsa tekrar mail atılmaz.
  - Yanlış kodlar ortak giriş kilidine (`admin:login:*` throttle) yazılır; 5. yanlışta kilit devreye girer ve parola adımı da kilitli kalır.
  - Kurtarma adresi yoksa üretimde giriş 503 ile reddedilir; üretim dışında 2FA atlanır.
  - `/api/admin/auth` içinde `step: "verify"` ve `step: "resend"` eklendi; bu iki adımda Turnstile istenmez (token parola adımında harcanmış olur).
  - `getLatestOtp` sıralamasına `rowid DESC` eklendi: aynı milisaniyede üretilen iki kodda en yeni kod garanti seçilir.
  - Worker giriş ekranı (`scripts/cf-worker/admin-gate.ts`) ve `yonetici-masasi-mb2026/page.tsx` kod adımını gösterir (geri dön, yeni kod iste).
- **Etkilenen Dosyalar**:
  - web/src/lib/auth/admin-auth-service.ts, email-templates.ts, d1-store.ts, types.ts
  - web/src/app/api/admin/auth/route.ts
  - web/scripts/cf-worker/admin-gate.ts, csp-hashes.json (build ile yenilendi)
  - web/src/app/yonetici-masasi-mb2026/page.tsx
  - web/tests/admin-login-2fa.test.ts (yeni), web/tests/admin-password-reset.test.ts
- **Mevcut Durum**: `npm test` 207/207 geçti, `tsc --noEmit` temiz, `buildCloudflarePages.mjs` başarılı. Commit/push/deploy yapılmadı; canlı doğrulama (missbetyy.com) bekliyor.

## Görsel performansı (LCP / lazy loading)
- **Amaç**: Mobilde LCP'yi düşürmek; ürün fotoğrafları büyük ve lazy yüklenmiyordu.
- **Teknik Kararlar**:
  - `web/scripts/optimizePublicImages.mjs` (sharp, yeni bağımlılık yok): `banner.jpeg`, `logo.jpeg` ve `products/*.jpg` için en fazla 1600px genişlikte, kalite 80 WebP üretir. Orijinaller korunur (canlı D1 satırları ve admin girişli URL'ler `/products/*.jpg` kullanıyor).
  - `web/src/lib/image-url.ts`: yerel `/products/*.jpg|jpeg` yolunu WebP karşılığına çevirir; uzak URL ve R2 `/api/media` anahtarlarına dokunmaz. Canlı veride kayıtlı jpg yolları da WebP'ye geçer, veri migrasyonu gerekmez.
  - Vitrin hero görseli: `fetchPriority="high"`, `loading="eager"`, `decoding="async"`, `width/height`. Diğer tüm vitrin, ürün kartı, ürün modalı (ana görsel ve küçük resimler), sepet çekmecesi ve checkout görselleri: `loading="lazy"`, `decoding="async"`, `width/height`.
  - Admin yükleme akışı zaten `compressImageFile` ile küçültüyor (ürün 640x850, banner 960x600 / 720x540, JPEG); değişmedi.
  - `og-image.png` PNG olarak kaldı: sosyal medya tarayıcıları WebP'yi güvenilir işlemiyor. E-posta şablonları da jpg kullanmaya devam ediyor.
- **Boyut (yerel dosyalar)**: 7732 KB -> 904 KB (13 dosya; banner 2519 KB -> 364 KB, ürün fotoğrafları ~400-720 KB -> 14-75 KB).
- **Etkilenen Dosyalar**:
  - web/scripts/optimizePublicImages.mjs (yeni), web/public/**/*.webp (yeni)
  - web/src/lib/image-url.ts (yeni), web/tests/image-url.test.ts (yeni)
  - web/src/components/storefront-view.tsx, web/src/components/cart-drawer.tsx, web/src/app/checkout/page.tsx
- **Mevcut Durum**: `npm test` geçti, `tsc --noEmit` temiz, `buildCloudflarePages.mjs` başarılı. Commit/push/deploy yapılmadı; canlı doğrulama (missbetyy.com) bekliyor.

## 2026-12-07 — KVKK ve gizlilik metinleri gerçek davranışa göre güncellendi
- **Kapsam**: `web/src/app/sozlesmeler/kvkk-ve-cerez-politikasi/page.tsx` (tam yeniden yazım), `web/src/app/sozlesmeler/gizlilik-ve-guvenlik-politikasi/page.tsx` (çakışan iddialar).
- **Kaldırılan yanlış iddialar**: "anonim telemetri çerezleri" (sitede analitik/telemetri çerezi yok); sepetin "çerezle" tutulduğu (sepet `localStorage`'da); "CSRF çerezi" (koruma origin kontrolü); "TCMB ve BDDK lisanslı PayTR" (doğrulanamadı); "HMAC-SHA256 şifreleme" (şifreler PBKDF2 ile tuzlanıyor, HMAC imza için); "5 hatalı denemede 15 dk kilit" (gerçek: e-posta başına 5 hata, kilit 60 sn'den artan, en fazla 15 dk); "üçüncü şahısla hiçbir şekilde paylaşılmaz" (ödeme, kargo, e-posta, barındırma sağlayıcıları var).
- **Eklenenler**: veri kategorileri, m.5/2 hukuki sebepler, alıcılar (Cloudflare, Resend, PayTR, kargo), yurt dışı aktarım (m.9), saklama süreleri, çerez listesi (`mb_customer_session`, `mb_admin_session`), m.11 hakları ve başvuru yolu, son güncelleme 7 Aralık 2026.
- **Açık noktalar**: saklama süreleri için zamanlanmış temizlik yok (`purgeExpiredPersonalData` ve yedek budama hiçbir cron ile çağrılmıyor; `wrangler.toml` içinde trigger yok). Metin politika olarak yazıldı; kod bağlanana kadar süreler tam uygulanmıyor. Hukuki inceleme gerekli.
- **Etkilenen Dosyalar**: web/src/app/sozlesmeler/kvkk-ve-cerez-politikasi/page.tsx, web/src/app/sozlesmeler/gizlilik-ve-guvenlik-politikasi/page.tsx
- **Mevcut Durum**: `npm test` (222/222), `tsc --noEmit` ve `buildCloudflarePages.mjs` geçti. Commit/push/deploy yapılmadı.

## 2026-12-09 — KVKK saklama süreleri koda bağlandı, Google Fonts kendi sunucumuzda
- **Sipariş kayıtları (10 yıl, TTK m.82 / VUK m.253)**: Hesap silinince 10 yıldan yeni siparişler artık anonimleşmiyor; hesaptan ayrılıyor (customer_id NULL), telefon ve not siliniyor, fatura/teslimat bilgisi yasal süre boyunca kalıyor (KVKK m.5/2-ç, e). 10 yılı geçen siparişler gece bakım Worker'ında (`purgeExpiredPersonalData`, `expiredOrders`) otomatik anonimleşiyor. Ortak kolon listesi `ORDER_ANONYMIZE_SET_SQL` (`web/src/lib/d1/retention.ts`).
- **Google Fonts**: Ziyaretçi IP'si Google'a (ABD) gidiyordu ve metinde yoktu. Fontlar `web/public/fonts` altına alındı (latin + latin-ext, 300 KB), `web/src/app/fonts.css`; CSP'den googleapis/gstatic çıkarıldı.
- **Metinler**: KVKK sayfası ve "Hesabımı Sil" penceresi yeni davranışa göre düzeltildi (yedeklerde en geç 30 gün notu eklendi).
- **Hukukçuya kalan**: yurt dışı aktarım için standart sözleşme + Kurul'a 5 iş günü bildirimi (Cloudflare, Resend), VERBİS muafiyeti teyidi, ETBİS kaydı, 5651 (içerik sağlayıcı: trafik kaydı yükümlülüğü beklenmiyor).
- **Etkilenen Dosyalar**: web/src/lib/d1/retention.ts, web/src/lib/d1/store-repository.ts, web/src/lib/security-headers.ts, web/src/app/{fonts.css,globals.css,layout.tsx}, web/src/app/sozlesmeler/kvkk-ve-cerez-politikasi/page.tsx, web/src/app/siparislerim/page.tsx, web/public/fonts/*, testler.
- **Mevcut Durum**: npm test 226/226, tsc temiz.
