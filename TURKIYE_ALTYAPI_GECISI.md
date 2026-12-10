# Miss Betyy Butik — Türkiye Altyapısına Geçiş Planı (KVKK Madde 9 Uyumlu)

> Bu doküman, kişisel verilerin yurt dışına aktarımı yükümlülüklerini (KVKK m.9 Standart Sözleşme + 5 iş günü Kurul bildirimi) tamamen ortadan kaldırmak için altyapıyı adım adım Türkiye sınırları içine taşıma yol haritasıdır.

---

## 🎯 Amaç ve Kapsam

KVKK Madde 9 uyarınca müşteriye ait ad-soyad, telefon, e-posta, teslimat adresi, TCKN ve sipariş kayıtlarının yurt dışı şirket/sunucular yerine **%100 Türkiye veri merkezlerinde** tutulması hedeflenir.

**Zaten temiz / Türkiye içi olan parçalar:**
- **Ödeme:** `PayTR` (BDDK & TCMB lisanslı Türkiye ödeme kuruluşu)
- **Yazı tipleri:** `web/src/app/fonts.css` üzerinden self-hosted (`/fonts/*.woff2`, Google Fonts'a istek gitmiyor)
- **Uygulama telemetrisi:** `web/src/telemetry/logger.ts` yalnızca konsol logu yazar; Firebase çağrısı yapmaz

---

## Faz 1 — Masrafsız (0 TL) ve Küçük Kod / Konfigürasyon Adımları

Mevcut canlı siteyi (`https://missbetyy.com`) bozmadan depoda tamamlanan/tamamlanacak sıfır maliyetli hazırlıklar:

- [x] **Self-hosted üretim veritabanı desteği (`web/src/lib/runtime-env.ts`):** Node.js üretim modunda (`next start`) `SQLITE_DB_PATH` veya `SELF_HOSTED_STORAGE=1` tanımlıysa `D1_BINDING_MISSING` fırlatmadan yerel SQLite (`LocalSqliteD1Adapter`) üzerinde çalışabilme.
- [x] **Self-hosted medya depolama desteği (`web/src/lib/media-store.ts`):** `MEDIA_STORAGE_DIR` veya `SELF_HOSTED_STORAGE=1` tanımlıysa Cloudflare R2 olmadan sunucu yerel diskinden `/api/media` yükleme ve sunum desteği.
- [x] **Cloudflare Web Analytics CSP temizliği (`web/src/lib/security-headers.ts`):** `cloudflareinsights.com` yalnızca `NEXT_PUBLIC_ENABLE_CF_ANALYTICS=1` olduğunda CSP içine eklenir; varsayılan derlemede kaldırılmıştır.
- [x] **TR sunucu ortam şablonu ve şifreli yerel yedekleme scripti (`web/.env.tr.example`, `web/scripts/backupSqlite.mjs`):** `BACKUP_ENCRYPTION_KEY` ile `AES-256-GCM` şifreli SQLite yedeği alan cron uyumlu script eklendi.
- [x] **Taşınabilir Node.js / Docker TR paketi (`web/Dockerfile`, `web/.dockerignore`, `docker-compose.tr.yml`):** TR VPS üzerinde `docker compose -f docker-compose.tr.yml up -d --build` ile sıfır Cloudflare bağımlılığıyla tek komutta ayağa kalkma desteği eklendi (0 TL).
- [x] **Cloudflare Web Analytics kontrolü:** Canlı `https://missbetyy.com/` HTML çıktısında `cloudflareinsights` betiği bulunmadığı doğrulandı ve CSP'den çıkarıldı (0 TL).
- [x] **Dahili CAPTCHA anahtarı (Turnstile alternatifi):** `CAPTCHA_PROVIDER=internal` / `NEXT_PUBLIC_CAPTCHA_PROVIDER=internal` desteği eklendi (`web/src/lib/auth/human-check.ts`, `TurnstileWidget`, `security-headers.ts`). TR sunucusuna geçildiği anda tek env ayarıyla `challenges.cloudflare.com` çağrıları tamamen kapanır *(canlı site şu an Cloudflare üzerinde olduğu için mevcut Turnstile aktif bırakıldı)*.
- [x] **Admin panelden dış görsel URL temizliği:** Canlı `/api/products` ve `/api/settings` içinde sıfır harici CDN görsel URL'i bulunduğu doğrulandı; tüm görseller kendi sunucumuzdan (`/products/...` ve `/api/media?key=...`) servis ediliyor (0 TL).

---

## Faz 2 — Türkiye Sunucusu ve TR Mail Geçişi (~450 – 1.000 TL / Ay)

1. **TR Lokasyonlu Linux VPS Kurulumu (İstanbul / Ankara / İzmir DC):**
   - Önerilen minimum kaynak: `2 vCPU / 4 GB RAM / 50 GB NVMe` (~350–750 TL/ay).
   - Node.js 22 + kalıcı disk (`/var/lib/missbetyy/store.db` ve `/var/lib/missbetyy/media`) + ters vekil (`Caddy` veya `Nginx` + ücretsiz Let's Encrypt SSL).
   - `web/.env.tr.example` şablonu kopyalanıp `.env.local` doldurulur; `npx next build && npx next start` ile ayağa kalkar.
2. **TR Lokasyonlu Kurumsal SMTP ve Yönetici Posta Kutusu (~50–150 TL / Ay):**
   - `bildirim@missbetyy.com` ve `siparis@missbetyy.com` posta kutuları Türkiye veri merkezli bir kurumsal mail sağlayıcısında açılır (`SPF`, `DKIM`, `DMARC`, `rDNS` ayarlı).
   - `.env` içinde `SMTP_HOST`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_EMAIL=bildirim@missbetyy.com` tanımlanır (`RESEND_API_KEY` ve Gmail kullanılmaz).
3. **Veri Taşıma ve Gece Yedekleme Cron'u:**
   - Mevcut D1 verileri `web/scripts/exportD1Backup.mjs` ile tek sefer indirilir ve TR sunucusundaki SQLite dosyasına aktarılır; R2'deki `products/` veya `banners/` medya dosyaları `/var/lib/missbetyy/media` altına kopyalanır.
   - TR sunucusunda günlük `crontab`:
     `0 3 * * * cd /opt/missbetyy/web && SQLITE_DB_PATH=/var/lib/missbetyy/store.db BACKUP_DIR=/var/backups/missbetyy node scripts/backupSqlite.mjs`
     ve yedek dosyalarının TR içindeki ikinci bir yedekleme alanına (`rsync` / TR S3) şifreli kopyalanması.
4. **Cloudflare Proxy Kapatma / TR DNS:**
   - `missbetyy.com` ve `www.missbetyy.com` DNS kayıtları TR sunucu IP'sine çevrilir; Cloudflare DNS kullanılıyorsa **Turuncu Bulut (Proxy) kesinlikle kapatılır (`DNS Only`)** ya da TR tabanlı DNS'e geçilir.

---

## Faz 3 — Geçiş Sonrası Doğrulama ve KVKK Kapanışı

- [ ] `dig +short missbetyy.com` yalnızca Türkiye VPS IP'sini döndürüyor (Cloudflare Proxy IP'si yok).
- [ ] Tarayıcı Ağ (Network) sekmesinde açılış, üyelik, sepet ve ödeme adımlarında **PayTR** (`www.paytr.com`) dışında hiçbir yabancı alan adına (`cloudflare`, `googleapis`, `resend`, `gstatic`) istek atılmıyor.
- [ ] Kayıt OTP, şifre sıfırlama, sipariş onayı ve iade e-postaları TR SMTP üzerinden sorunsuz düşüyor.
- [ ] 1 ₺ canlı PayTR kart ödemesi + callback (`paid`) + yönetim paneli iade akışı doğrulanıyor.
- [ ] Eski `cloudflare` (`misbetyy-butik` / `misbetyy-db` / `misbetyy-media`) ve `hopem-software-cloud` secret/verileri güvenle siliniyor.
- [ ] Sitedeki [Gizlilik Politikası](web/src/app/sozlesmeler/gizlilik-ve-guvenlik-politikasi/page.tsx) ve KVKK aydınlatma metinleri *"veriler Türkiye sınırları içindeki sunucularda işlenmektedir"* şeklinde güncellenip son hukuki onay alınıyor.
