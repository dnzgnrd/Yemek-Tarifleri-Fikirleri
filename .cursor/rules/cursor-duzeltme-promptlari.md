# Düzeltme Promptları (zip incelemesinden)

Sırayla, birer birer ver. Her birinden sonra Cursor'ın test sonucunu bana yapıştır.
**A grubu yayından önce şart. B grubu iyi olur, A bitince yapılır.**

---

## A1) Anonim yükleme kötüye kullanımına karşı koruma (backend)

```
Anonim yükleme kötüye kullanımına karşı koruma ekle. Kurallardaki upload-security-spam,
php-backend-api ve workflow kurallarına uy. Önce kısa plan yaz.

Sorunlar (kodu inceledim):
- CreateRecipeService: rate limit status() ile kontrol ediliyor ama hit() sadece başarılı
  kayıttan SONRA yapılıyor ve status + hit atomik değil. Aynı anda gönderilen çok sayıda
  istek "saatte 3" limitini aşıp her biri 100 MB'a kadar dosya yazabilir.
- Aynı yarış, RateLimiter kullanan her yerde var (yorum, puan, rapor, suggest, admin).
- Tüm siteyi kapsayan bir üst sınır yok: çok sayıda IP ile disk doldurulabilir.

Yap:
1. RateLimiter'a atomik bir consume(actionKey, clientHash, maxHits, windowSeconds) ekle:
   tek SQL ile (INSERT ... ON DUPLICATE KEY UPDATE) pencere sıfırlama ve sayaç artırma, sonra
   güncel sayıyı oku; max aşılırsa RateLimitException (doğru Retry-After ile). Mevcut
   status() + hit() ikilisini kullanan yerleri consume'a taşı. Başarısız token ve admin
   denemelerinde mevcut davranış (sadece başarısız denemeler sayılır) korunsun, ama kontrol
   ve artırma atomik olsun.
2. recipe_create: validator geçtikten sonra, dosya işlemeye BAŞLAMADAN önce consume çağır.
   Böylece hatalı doğrulamalar hak yemez ama eşzamanlı istekler de limiti aşamaz.
3. Genel üst sınır: .env'e GLOBAL_CREATE_PER_DAY (varsayılan 200) ve MIN_FREE_DISK_MB
   (varsayılan 2048). Sabit bir client_hash ("global") ile günlük sayaç tut. Sayaç aşılırsa
   veya disk_free_space(uploads klasörü) eşiğin altındaysa 503 + Retry-After ve
   "Şu an yeni tarif alınamıyor, daha sonra tekrar dene." Bu kontrol dosya işlemeden önce
   yapılsın. .env.example ve README'yi güncelle.
4. UpdateRecipeService: başarılı düzenlemeler için de IP + slug başına saatte 20 sınır
   (consume) ekle.
5. Testler (tmp-upload-tests/ altında), sonuçları tablo halinde göster: 20 eşzamanlı POST
   (PHP curl_multi) ile saatte 3 sınırının aşılmadığı; global sayaç; disk eşiği (env değerini
   çok büyük yaparak 503); mevcut tüm rate limit testlerinin (429 ve Retry-After) hâlâ geçtiği.
   Test tariflerini ve dosyalarını temizle.
```

---

## A2) Gerçek ziyaretçi IP'si (proxy arkasında)

```
ClientHash::clientIp() sadece REMOTE_ADDR okuyor. Site Cloudflare veya hosting proxy'sinin
arkasına girince tüm ziyaretçiler tek IP gibi görünür: rate limit herkesi birden kilitler,
puan tekilliği (IP + User-Agent) bozulur, admin deneme sayacı ortaklaşır. Düzelt, önce kısa
plan yaz:

1. .env: TRUSTED_PROXIES (virgülle ayrılmış IP/CIDR listesi, varsayılan boş) ve
   CLIENT_IP_HEADER (CF-Connecting-IP veya X-Forwarded-For; varsayılan boş). Varsayılan
   davranış AYNEN şimdiki gibi: header yok sayılır, REMOTE_ADDR kullanılır (yerel geliştirme
   bozulmasın).
2. clientIp(): REMOTE_ADDR, TRUSTED_PROXIES içindeyse VE header tanımlıysa header'dan IP al.
   X-Forwarded-For için SAĞDAN başlayarak ilk güvenilmeyen adresi al (soldan alma; sahte
   header'a karşı). Her adres filter_var(FILTER_VALIDATE_IP) ile doğrulansın; geçersizse
   REMOTE_ADDR'e düş.
3. IPv6 için rate limit ve hash'te adresi /64 önekine indir (aynı kullanıcı /64 içinde adres
   değiştirerek limiti aşmasın). IPv4 aynen kalsın.
4. README'ye ve .env.example'a açıklama + Cloudflare örneği ekle (Cloudflare IP aralıklarını
   elle yazma, README'de resmi listeye bağlantı ver ve "güncel tut" uyarısı koy).
5. Testler: header sahte gönderilince (güvenilmeyen REMOTE_ADDR) yok sayıldığı; güvenilen
   proxy'den geleni kabul ettiği; X-Forwarded-For zincirinde sahte soldaki adreslerin
   atlandığı; IPv6 /64 normalizasyonu; geçersiz IP'de düşme. Sonuçları tablo halinde yaz.
```

---

## A3) Rapor sistemi düzeltmeleri

```
Rapor ve moderasyon akışında bulduğum hataları düzelt. Kurallara uy, önce kısa plan yaz.

Hatalar:
- Admin "unhide" tarifi/yorumu açınca report_count sıfırlanmıyor. Sayı zaten 3 veya üstü
  olduğu için SONRAKİ TEK rapor içeriği anında yeniden gizliyor.
- Yorumları gizleme ve silme uçları var ama yorum için unhide ucu yok (otomatik gizlenen
  yorum geri açılamıyor).
- Üç farklı IP herhangi bir tarifi gizleyebiliyor ve admin bundan haberdar olmuyor.

Yap:
1. Migration (database/migrations/ + schema.sql): reports tablosuna status ENUM('open',
   'resolved') DEFAULT 'open' ekle. Otomatik gizleme sadece 'open' raporları saysın.
2. Admin unhide (tarif ve yorum): ilgili 'open' raporları 'resolved' yap ve report_count'u
   sıfırla; sonraki yeni raporlar yine sayılsın.
3. POST /api/admin/comments/{id}/unhide ucunu ekle (AdminController, AdminService, route,
   frontend admin.ts ve AdminPage'de "Geri aç" butonu).
4. Eşik .env'den okunsun: REPORT_AUTO_HIDE_THRESHOLD (varsayılan 3).
5. reason alanı: sabit liste (spam, uygunsuz, telif, yanlis_bilgi, diger) + opsiyonel not
   (en fazla 300 karakter) olarak ayrı doğrula. Mevcut ReportModal bu listeyi kullansın.
6. Admin paneli: "Otomatik gizlenenler" filtresi ve açık rapor sayısı en üstte görünsün.
7. Testler: unhide sonrası tek rapor gizlemiyor, 3 yeni rapor gizliyor; yorum unhide;
   resolved raporlar sayılmıyor; eski veriyle migration çalışıyor. Tablo halinde göster.
```

---

## A4) Global hata yönetimi ve loglama (backend)

```
Backend'de merkezi hata yönetimi ve loglama ekle. Kurallara uy, önce kısa plan yaz.

Sorunlar:
- RecipeController::index() ve show() içinde try/catch yok; yakalanmayan bir PDOException PHP
  hata sayfasına döner ve display_errors açıksa yol/SQL sızdırır.
- Controller'lardaki catch (\Throwable) blokları 500 döndürüyor ama hatayı HİÇBİR YERE
  yazmıyor; canlıda neyin bozulduğunu göremeyiz.
- ?q[]=x gibi dizi parametreleri "Array" metnine dönüşüp uyarı üretiyor.

Yap:
1. bootstrap'ta set_exception_handler ve set_error_handler: yakalanmayan her şey JSON
   {data:null, error:'Sunucu hatası.'} + 500 olsun, güvenlik başlıkları dahil. APP_DEBUG=true
   iken (sadece local) mesaj görünsün.
2. App\Log::error(Throwable, array $context) yardımcısı: error_log ile tek satır JSON yaz
   (zaman, istek id'si, yöntem, yol, istisna sınıfı, mesaj, dosya:satır). Token, parola, ham
   IP, çerez ve istek gövdesi ASLA yazılmasın. Tüm controller catch (\Throwable) bloklarında
   bu yardımcıyı çağır.
3. Her istek için kısa X-Request-Id üret, cevaba ekle ve log'a yaz.
4. APP_ENV local değilse ini_set('display_errors','0') ve log_errors açık olsun.
5. Sorgu parametreleri: q, category, sort, page string değilse 422 + Türkçe mesaj
   (RecipeController index/suggest ve ilgili diğer uçlar).
6. Testler: bilerek DB bağlantısını bozup /api/recipes isteği (JSON 500, ayrıntı sızmıyor,
   log satırı oluşuyor), ?q[]=x, X-Request-Id varlığı. Tablo halinde göster.
```

---

## A5) Üretim hazırlığı: tehlikeli betikler ve yayın rehberi

```
Üretime çıkmadan önce hazırlık. Önce kısa plan yaz, kod dışı belgeleri ayrı ayrı oluştur.

1. backend/scripts/cleanup-test-recipes.php: şu an id 1-6 hariç TÜM tarifleri ve tüm raporları
   siliyor ve hiçbir koruması yok. Canlıda gerçek veriyi yok eder. Düzelt: APP_ENV production
   ise çalışmayı reddet; varsayılan "dry-run" olsun (neyi sileceğini listeler), gerçekten
   silmek için --confirm parametresi gereksin. Aynı korumayı backend/scripts/test-recipe-delete.php
   ve diğer geliştirme betiklerine de ekle. Betikleri backend/dev-tools/ altına taşı,
   yolları ve README'yi güncelle.
2. tmp-upload-tests/ klasörü zaten .gitignore'da ama zip/deploy'a girmemeli: .dockerignore
   veya deploy dışlama listesi örneği ekle, README'ye "yayına gönderme" notu yaz.
3. bin/purge-rate-limits.php: 2 günden eski rate_limits satırlarını siler, cron'dan
   çalıştırılabilir. Ayrıca uploads'ta veritabanında karşılığı olmayan yetim dosyaları
   listeleyen (silmeyen, --delete ile silen) bin/find-orphan-uploads.php yaz.
4. docs/DEPLOY.md ve deploy/ klasörü (örnek yapılandırmalar):
   - Apache ve Nginx örnekleri: DocumentRoot backend/public, /api için PHP, frontend/dist
     statik, SPA yönlendirmesi (/tarifler, /tarif/... gibi yolları index.html'e düşür),
     /uploads statik (PHP çalıştırma kapalı), .user.ini ve gizli dosyalar için erişim engeli.
   - Statik siteye GERÇEK HTTP başlıkları ekle: Content-Security-Policy (frame-ancestors
     dahil; meta CSP bunu yok sayar), X-Frame-Options, X-Content-Type-Options, Referrer-Policy,
     HSTS (sadece HTTPS'te), Permissions-Policy: microphone=(self) (sesli arama için; API'deki
     microphone=() ile karıştırma). service-worker.js için Cache-Control: no-cache.
   - Veritabanı: root yerine yalnızca SELECT, INSERT, UPDATE, DELETE yetkili ayrı kullanıcı;
     yedekleme (günlük mysqldump + dosya yedeği) ve geri yükleme adımları.
   - php.ini üretim değerleri (display_errors=Off, log_errors=On, upload/post limitleri),
     .env dosyasının web kökü DIŞINDA ve sadece sunucu kullanıcısı tarafından okunur olması.
   - Cron örnekleri (rate limit temizliği), log rotasyonu, disk doluluk izleme.
   - Yayın öncesi kontrol listesi (APP_ENV=production, APP_DEBUG=false, güçlü ADMIN_TOKEN ve
     RATING_SALT, CORS_ORIGIN gerçek alan adı, HTTPS, test tariflerinin temizliği).
Gerçek alan adı, şifre veya IP yazma; yer tutucu kullan. Bitirince oluşturduğun dosyaları listele.
```

---

## A6) Gizlilik, yasal sayfalar ve fontların kendi sunucudan yüklenmesi

```
Üyeliksiz, herkesin içerik yükleyebildiği bir site için gerekli sayfaları ve gizlilik
iyileştirmelerini ekle. Yeni paket gerektiren maddeden önce bana sor (font paketi için
onay veriyorum: @fontsource/fredoka ve @fontsource/nunito).

1. Fontlar: Google Fonts bağlantılarını (index.html) kaldır, @fontsource ile kendi sunucundan
   yükle ve latin-ext alt kümesini dahil et (ş ğ ı İ ö ü ç doğru görünsün; ekranda kontrol et).
   vite.config.ts içindeki PROD_CSP'den fonts.googleapis.com ve fonts.gstatic.com izinlerini
   çıkar. Ziyaretçilerin IP'si Google'a gitmesin.
2. Yeni sayfalar ve footer bağlantıları, Tatlı Mutfak diliyle: /gizlilik, /kullanim-kosullari,
   /iletisim. İçerik taslağı Türkçe olsun ve işletenin bilgileri (ad, e-posta, adres) için
   [DOLDUR] yer tutucuları kullan; hukuki iddialar uydurma. Şunlar anlatılsın: hangi veriler
   işleniyor (tarif/yorum içeriği, takma ad, IP'den türetilen hash, rate limit kayıtları,
   güvenlik logları, tarayıcıda saklanan düzenleme kodu ve yorumcu adı), ne kadar saklanıyor
   ([DOLDUR] süre), kullanıcının içerik silme hakkı (düzenleme koduyla veya iletişimden),
   sesli arama/yazma özelliğinin tarayıcı tarafından ses tanıma servisine ses gönderebileceği,
   kullanılıyorsa Cloudflare/Turnstile gibi üçüncü taraflar.
3. İçerik bildirme: /iletisim sayfasında "Bir içeriği bildir" bölümü (tarif bağlantısı, sebep,
   iletişim e-postası alanları). Gönderim mevcut POST /api/reports akışını kullanabilirse onu
   kullan, yoksa mailto bağlantısı; yeni bir tablo yapma.
4. SEO ve gizlilik: public/robots.txt (Disallow: /admin ve /tarif/*/duzenle), admin ve
   düzenleme sayfalarında <meta name="robots" content="noindex">.
5. Cookie/depolama: site yalnızca zorunlu tarayıcı depolaması kullanıyorsa (düzenleme kodu,
   yorumcu adı, admin oturumu) bunu gizlilik sayfasında açıkla; ayrı çerez bannerı gerekip
   gerekmediği konusunda bir şey iddia etme, README'ye "hukuki danışmanlık alın" notu ekle.
6. npx tsc --noEmit ve npm run build çalıştır. Nasıl test edeceğimi yaz (fontlar, yeni
   sayfalar, footer bağlantıları, robots.txt, ağ sekmesinde Google isteği olmaması).
```

---

# B grubu (A bittikten sonra)

## B1) Görsel işleme düzeltmeleri

```
CoverUploader'daki üç sorunu düzelt. Önce kısa plan yaz.
1. Telefon fotoğrafları yan dönüyor: GD yeniden kodlama EXIF yönünü uygulamadan siliyor.
   JPEG için exif_read_data ile Orientation oku (exif eklentisi yoksa atla, hata verme) ve
   imagerotate/imageflip ile düzelt, sonra yeniden kodla.
2. Şeffaf PNG/WebP, JPEG'e çevrilirken siyah zemin oluyor: kanvası önce beyaza boya
   (imagefill), sonra görseli üstüne kopyala.
3. Küçük dosya boyutlu ama dev piksel boyutlu görseller (decompression bomb) belleği doldurabilir:
   GD ile açmadan önce getimagesize ile genişlik ve yüksekliği kontrol et; genişlik veya yükseklik
   12000'i ya da toplam piksel 40 milyonu aşarsa 422 + "Görsel çok büyük (piksel olarak)."
Testler: dönük EXIF'li örnek, şeffaf PNG, 20000x20000 piksellik küçük dosya. Tablo halinde göster.
```

## B2) Yasaklı kelime kontrolünü güçlendir

```
Text::containsBannedWord mb_strtolower kullanıyor; "SİKTİR" gibi büyük İ ile yazılanlar
"si̇ktir" (birleşik noktalı) olup listeyi atlatabilir. Düzelt, önce kısa plan yaz:
1. Karşılaştırmadan önce hem metni hem kelimeleri Text::turkishFold ile düzleştir ve şunları
   uygula: harfler arasındaki nokta, tire, boşluk ve alt çizgiyi kaldır ("s.i.k.t.i.r"),
   ardışık tekrar harfleri tek harfe indir ("siiiktir"), yaygın harf-rakam benzetmelerini çevir
   (0→o, 1→i, 3→e, 4→a, 5→s, @→a).
2. Çok kısa kelimelerde (4 harf ve altı, örneğin "amk") kelime sınırı kuralı uygula ki masum
   kelimelerin içinde eşleşmesin; uzun kelimeler alt dize olarak aransın.
3. Listeyi config/banned_words.php içinde tut ve rastgele ek kelime yazma; yapıyı genişletmeye
   hazır bırak.
4. Testler (tablo halinde): "SİKTİR", "s.i.k.t.i.r", "siiiktir", "amk" ve "kamkat"/masum
   örnekler, doğru pozitif ve yanlış pozitif sayısı.
```

## B3) Service worker düzeltmeleri

```
service-worker.js'te iki sorun var. Sadece bu dosyayı (ve gerekiyorsa kayıt kodunu) değiştir:
1. Navigasyon istekleri URL'nin tamamıyla (arama parametreleri dahil) SHELL_CACHE'e yazılıyor;
   her /tarifler?q=... ve sayfa numarası yeni bir girdi oluşturup sınırsız büyüyor. Navigasyon
   cevaplarını tek bir sabit anahtar altında ('/index.html') sakla, URL'ye göre ayrı girdi açma.
   Çevrimdışı yedekte de o anahtarı kullan.
2. /api ve /uploads için respondWith(fetch(request)) yerine fetch olayında hiç müdahale etme
   (return; ile tarayıcıya bırak). Böylece video Range istekleri ve akış SW'den geçmez.
3. CACHE_VERSION'ı tarifler-v3 yap (eski cache'ler silinsin).
Nasıl test edeceğimi yaz: Cache Storage'da shell girdi sayısı, çevrimdışı shell, video oynatma
ve seek, /api isteklerinin SW tarafından görünmemesi.
```

## B4) Sıralama ve sayaçlar

```
1. "En yüksek puan" sıralaması: tek oyla 5.0 olan tarif, 100 oyla 4.8 olanın önüne geçiyor.
   Ağırlıklı puan kullan: (v*R + m*C) / (v + m) (v: oy sayısı, R: tarifin ortalaması, C: tüm
   tarifler ortalaması, m=5). Sıralamada kullan; görünen ortalama olarak gerçek ortalama kalsın.
2. "Popüler" şu an rating_count'a göre sıralıyor, view_count'a değil. Popüleri görüntülenme
   (view_count) ve oy sayısını birlikte dikkate alacak şekilde tanımla ve açıkla (örn.
   view_count + 5*rating_count), arayüzdeki etiket aynı kalsın.
3. view_count her GET'te artıyor (bot ve yenileme şişirir): aynı istemci hash'i için aynı tarifte
   saatte en fazla 1 artış (rate_limits'te view:<recipe_id> anahtarıyla) olsun.
4. Slug::unique yarışı: aynı başlıkla aynı anda iki kayıt 1062 (UNIQUE) hatasıyla 500 veriyor.
   CreateRecipeService'te bu hatayı yakalayıp slug'ı yenileyerek en fazla 3 kez tekrar dene.
Testler ve sonuçları tablo halinde göster.
```

## B5) .cursor/rules klasörünü sadeleştir

```
.cursor/rules klasörünü düzenle, içerik anlamını değiştirme:
1. cursor-sayfa-promptlari.md (16 KB) bir kural değil, prompt notu. docs/prompts/ altına taşı.
2. Üç tasarım dosyası var (15-tasarim.mdc, design-system.mdc, tasarim-notlari.md) ve
   birbirine yönlendiriyor. Hepsini TEK bir tasarim.mdc dosyasında birleştir (frontmatter ile:
   description, globs: frontend/src/**/*.tsx, frontend/src/**/*.css, frontend/tailwind.config.*,
   alwaysApply: false). Tekrarları ve çelişkileri kaldır, renk token'ları, fontlar, kategori
   eşleşmeleri, FoodIcons referans SVG'leri, bileşen kuralları ve erişilebilirlik kurallarını
   koru.
3. Frontmatter'ı olmayan .md kural dosyası kalmasın.
4. Sadece project-overview.mdc ve workflow.mdc alwaysApply: true kalsın.
5. Yaptığın değişikliği özetle ve dosya listesini göster.
```
