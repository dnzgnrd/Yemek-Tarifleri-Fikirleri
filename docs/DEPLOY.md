# Yayın rehberi (Tarifler)

Gerçek alan adı, IP veya parola yazma; aşağıdaki yer tutucuları kendi ortamınla değiştir.

## Mimari

| Parça | Yol | Not |
|--------|-----|-----|
| API DocumentRoot | `backend/public` | PHP yalnızca burada |
| Statik SPA | `frontend/dist` | `npm run build` sonrası |
| Uploads | `backend/public/uploads` | PHP kapalı |
| `.env` | `backend/.env` | **web kökü dışı** okuma; yalnızca sunucu kullanıcısı |

Örnek config: `deploy/apache-vhost.example.conf`, `deploy/nginx.example.conf`.

## Veritabanı yedek (migration öncesi)

Migration uygulamadan önce yerel/prod dump al:

```bash
mysqldump -u root tarifler > /var/backups/tarifler-before-auth-stage1-$(date +%F).sql
```

Windows (XAMPP) örneği:

```powershell
& C:\xampp\mysql\bin\mysqldump.exe --host=127.0.0.1 -uroot tarifler -r "$env:USERPROFILE\Desktop\tarifler-backup-$(Get-Date -Format yyyyMMdd).sql"
```

Auth migration’lar (yedek sonrası sırayla):
- `database/migrations/2026-12-05_auth_stage1.sql`
- `database/migrations/2026-12-05_drop_edit_token_hash.sql`

## Yayın öncesi kontrol listesi

- [ ] `APP_ENV=production`
- [ ] `APP_DEBUG=0` (veya `false`)
- [ ] Güçlü `ADMIN_TOKEN` (`change-me` / boş → API başlamaz)
- [ ] `RATING_SALT`: en az **32 karakter rastgele**; `.env.example` yer tutucusu gerçek değer değildir. **Sonradan değiştirme** — `voter_hash` / `ip_hash` / `reporter_hash` / `rate_limits.client_hash` uyumu bozulur, mükerrer puan/yorum/rapor mümkün olur
- [ ] `CORS_ORIGIN=https://example.com` (gerçek frontend origin)
- [ ] HTTPS zorunlu; HSTS yalnızca HTTPS vhost’ta
- [ ] DB: root değil, `SELECT/INSERT/UPDATE/DELETE` kullanıcısı (`deploy/mysql-app-user.example.sql`)
- [ ] Test tarifleri temiz (`backend/dev-tools/cleanup-test-recipes.php` **yalnızca local**)
- [ ] `tmp-upload-tests/`, `backend/dev-tools/` paket/zip’te yok (`.dockerignore`, `deploy/exclude.txt`)
- [ ] Proxy varsa `TRUSTED_PROXIES` + `CLIENT_IP_HEADER` (Cloudflare listesini güncel tut)
- [ ] `REPORT_AUTO_HIDE_THRESHOLD`, `GLOBAL_CREATE_PER_DAY`, `MIN_FREE_DISK_MB` gözden geçirildi

## HTTP güvenlik başlıkları (statik site)

Meta CSP `frame-ancestors` uygulamaz. Sunucuda gerçek başlıklar kullan:

- `Content-Security-Policy` (`frame-ancestors 'none'` dahil)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security` (yalnız HTTPS)
- `Permissions-Policy: microphone=(self)` — sesli arama; API cevabındaki `microphone=()` ile karıştırma
- `service-worker.js` → `Cache-Control: no-cache`

## php.ini

Örnek: `deploy/php.ini.production.example`  
`display_errors=Off`, `log_errors=On`, upload/post limitleri video boyutuna uygun.

Kapak yükleme: GD zorunlu; telefon JPEG yönü için **exif** eklentisini açın (`extension=exif`). Yoksa EXIF Orientation uygulanmaz (sessizce atlanır), PNG/WebP etkilenmez.

## Veritabanı yedek / geri yükleme

```bash
# Yedek (günlük cron)
mysqldump -u backup_user -p tarifler > /var/backups/tarifler-$(date +%F).sql

# Uploads dosya yedeği
tar -czf /var/backups/tarifler-uploads-$(date +%F).tgz -C /var/www/tarifler/backend/public uploads

# Geri yükleme (dikkat: üzerine yazar)
mysql -u admin_user -p tarifler < /var/backups/tarifler-YYYY-MM-DD.sql
```

## Cron

Örnek crontab satırları: `deploy/cron.example.txt`.

```cron
# Veri azaltma — günde bir: eski rate_limits; resolved reporter_hash NULL; 90g+ ip_hash NULL
15 3 * * * /usr/bin/php /var/www/tarifler/bin/purge-rate-limits.php >> /var/log/tarifler-cron.log 2>&1
```

Ayrıca: orphan tarama, disk uyarısı (`deploy/cron.example.txt`).  
Şema: `database/migrations/2026-12-05_reporter_hash_nullable.sql` (resolved hash için).

## Log rotasyonu (logrotate)

Örnek: `deploy/logrotate.example` — uygulama logu + web sunucusu erişim/hata logları (IP içerir).

```bash
# Kurulum örneği
sudo cp deploy/logrotate.example /etc/logrotate.d/tarifler
# veya apache/nginx site log yollarını kendi vhost path'inle güncelle
```

Önerilen saklama: haftalık rotate, 8 kopya ≈ **~8 hafta** (politikana göre `rotate` / `daily` ayarla). Cloudflare panel logları ayrı politika (Cloudflare tarafı).

## Operasyon betikleri

| Betik | Açıklama |
|--------|-----------|
| `bin/purge-rate-limits.php` | Eski `rate_limits` sil; resolved `reporter_hash` ve 90g+ `comments.ip_hash` NULL |
| `bin/find-orphan-uploads.php` | Yetim dosya listesi; `--delete` ile sil |
| `backend/dev-tools/*` | Local only; production’da reddedilir |

## SPA yönlendirme

`/tarif/...`, `/gizlilik`, `/kullanim-kosullari`, `/iletisim`, `/admin` vb. yollar `index.html`’e düşmeli (`FallbackResource` / `try_files`).

`/admin` ve `/tarif/*/duzenle` için **X-Robots-Tag: noindex, nofollow** sunucu başlığı koy (`deploy/apache-vhost.example.conf`, `deploy/nginx.example.conf`). `robots.txt` içine `/admin` yazma.

## Deploy dışlama

Zip/rsync: `deploy/exclude.txt`. Docker: kök `.dockerignore`.
