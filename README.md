# Tarifler

Yemek tarifi sitesi. Tarif ekleme için **kullanıcı hesabı** (kullanıcı adı + şifre); yorum/puan/rapor anonim kalır. Düzenleme/silme yalnızca sahip oturumu veya yönetici ile.

- `frontend/` — React + Vite
- `backend/` — PHP API (`tarifler.local`)
- `database/` — MySQL şema / seed

## Yerel çalıştırma

1. XAMPP'ta Apache + MySQL açık olsun.
2. `backend/.env` doldur (örnek: `.env.example`).
3. Vhost: `backend/setup-apache.ps1` veya `apache-vhost.example.conf`.
4. Frontend: `cd frontend && npm install && npm run dev`

`php -S` ile video/yükleme testi yapma; Apache kullan.

Kapak JPEG’lerinde telefon yönü için PHP **exif** eklentisi önerilir (`exif_read_data`). Yoksa Orientation atlanır; görseller yeniden kodlanır ama döndürülmez.

## Yayına gönderme

- Ayrıntılı rehber: [`docs/DEPLOY.md`](docs/DEPLOY.md); örnekler: `deploy/`
- **Gönderme:** `tmp-upload-tests/`, `backend/dev-tools/`, `.cursor/`, `frontend/node_modules/`, `backend/.env` (bkz. `.dockerignore`, `deploy/exclude.txt`)
- Geliştirme betikleri: `backend/dev-tools/` (production’da çalışmaz; varsayılan dry-run, silmek için `--confirm`)
- Cron: `bin/purge-rate-limits.php` (rate_limits + hash NULL’lama), yetim tarama `bin/find-orphan-uploads.php`

## Hukuki / gizlilik

- Sayfalar: `/gizlilik`, `/kullanim-kosullari`, `/iletisim` — işletmeci alanları `[DOLDUR]` ile işaretli. **Hukuki danışmanlık alın**; bu metinler taslaktır.
- Çerez bannerı gerekip gerekmediği iddia edilmez; zorunlu depolama: oturum çerezi (HttpOnly), CSRF, yorumcu adı, admin oturumu.
- Fontlar kendi sunucudan (`@fontsource`); Google Fonts yok.

## Hesap / auth

- API: `POST /api/auth/register|login|logout|delete-account|forgot-password|reset-password|update-email`, `GET /api/auth/me`, `GET /api/me/recipes`
- Migration: `database/migrations/2026-12-05_auth_stage1.sql`, `2026-12-05_drop_edit_token_hash.sql`, `2026-12-05_email_password_reset.sql`
- FE: `/giris`, `/kayit`, `/sifremi-unuttum`, `/sifre-sifirla`, `/tariflerim`, `/hesabim`
- E-posta: kayıt zorunlu; sıfırlama `MAIL_DRIVER=log|mail`, `MAIL_FROM`, `APP_PUBLIC_URL` (bkz. `.env.example`). Yerelde (`MAIL_DRIVER=log`) bağlantı `backend/storage/logs/mail.log` içinde.

## TODO

- [ ] İşletmeci alanlarını doldur: `frontend/src/config/site.ts` (`contactEmail`, `operatorName`, saklama notları; `postalAddress` isteğe bağlı).

## PWA

- Manifest: `frontend/public/manifest.webmanifest`
- Service worker: `frontend/public/service-worker.js` (yalnızca production kaydı)
- İkonlar: `frontend/public/icons/icon-192.png`, `icon-512.png`
- Kurulum butonu: üst barda `InstallPwaButton` (tarayıcı `beforeinstallprompt` verdiğinde)
- Güncelleme: yeni SW hazır olunca altta “Yeni sürüm hazır” + Yenile (`PwaUpdateToast`)
- Runtime cache üst sınırı: ~60 kayıt (eski girdiler silinir); shell /api /uploads aynı
- Test: `cd frontend && npm run build && npm run preview` → Chrome DevTools → Application → Manifest / Service Workers

## Güvenlik notları

- `php.ini`: `expose_php = Off` → Apache restart
- İstersen `httpd.conf`: `ServerTokens Prod` ve `ServerSignature Off`
- API cevaplarında güvenlik başlıkları PHP tarafında set ediliyor
- Üretim build'de frontend CSP meta'sı `vite build` ile `dist/index.html`'e eklenir (dev'e dokunmaz)
- CSP `img-src`: `'self' data: blob:` — formdaki kapak önizlemesi `blob:` URL kullanır; `blob:` olmadan üretimde engellenir
- CSP `worker-src 'self'`: service worker için
- Rate limit atomik (`consume`): IP başına saatte 3 tarif; `GLOBAL_CREATE_PER_DAY` (varsayılan 200) ve `MIN_FREE_DISK_MB` (varsayılan 2048) aşımında create 503
- Düzenleme: aynı IP+slug için saatte en fazla 20
- Rapor: `REPORT_AUTO_HIDE_THRESHOLD` (varsayılan 3) kadar farklı open rapor → otomatik gizle; unhide open raporları `resolved` yapar ve sayacı sıfırlar
- Hata logları: `App\Log` → PHP/`error_log` (genelde Apache `error.log`; DocumentRoot dışında, web’den erişilemez). Ayrıntılı mesaj yalnızca `APP_ENV=local` + `APP_DEBUG=1`
- Gerçek ziyaretçi IP: varsayılan yalnızca `REMOTE_ADDR`. Header yalnızca `REMOTE_ADDR` güvenilir proxy listesindeyse okunur. Cloudflare örneği (CIDR’ları koda gömme; resmi listeden al ve **listeyi güncel tut**: https://www.cloudflare.com/ips/):
  ```
  TRUSTED_PROXIES=173.245.48.0/20,103.21.244.0/22,...   # cloudflare.com/ips'ten tam liste
  CLIENT_IP_HEADER=CF-Connecting-IP
  ```
