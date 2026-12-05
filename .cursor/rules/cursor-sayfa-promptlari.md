# Sayfa Tasarımı Promptları (sırayla, birer birer ver)

Sıra: **1) Tarif listesi sayfası → 2) Tarif detay sayfası → 3) Tarif ekleme ve düzenleme formları.**
Birini ver, Cursor bitirsin, kontrol et, sonra diğerine geç. Ana sayfaya dokunulmuyor.

---

## 1) Tarif listesi sayfası (/tarifler) ve özel sıralama menüsü

```
Tatlı Mutfak tasarım skill'ini kullan.

# Amaç
/tarifler sayfasının tasarımını yeniliyoruz ve tarayıcının kendi sıralama menüsünü (native
<select>; açılınca köşeleri keskin görünüyor) kendi tasarımımızla değiştiriyoruz. Ayrıca
sıralama satırı kategori çiplerine çok yakın, biraz daha aşağı alınacak.

# Sınırlar
Sadece görünüm ve bu bileşenin davranışı. Backend, API, tipler ve mevcut davranışlar
(q, category, sort, page URL parametreleri, geri tuşu, skeleton / boş / hata durumları,
sayfalama) AYNEN kalsın. Önce 5-6 satırlık kısa bir plan yaz, sonra uygula.

# 1. Sayfa başlığı alanı
- Solda 84px yuvarlak pastel daire (kategorinin pastel rengi), içinde kategori ikonu 56px.
- Yanında h1 (font-display, 44px, leading-tight): kategori seçiliyse kategori adı; q varsa
  “<q>” için sonuçlar; ikisi de yoksa "Tüm tarifler". Altında küçük muted metin:
  "12 tarif bulundu" (gerçek toplam sayı, tekil/çoğul ve 0 durumu doğru olsun).
- Kategori yoksa (Tüm tarifler / arama) daireye Donut ikonunu koy.

# 2. Arama ve kategori çipleri
- Kompakt arama kutusu: max-w-[560px], beyaz rounded-full, şeker gölgesi (0 4px 0 #F2C6D0),
  içinde input ve saffron "Ara" butonu (mevcut SearchBox ve öneri menüsü kalsın).
- Kategori çipleri: bir önceki turda düzelttiğimiz hali KORU (yatay kaydırılabilir, seçili
  çipte inset 3px ink çerçeve, kırpılma yok, aria-pressed).

# 3. Sıralama satırı ve özel menü (SortDropdown)
- Satır konumu: çiplerin altında mt-10 (40px) boşluk, kartlardan önce mb-7 (28px) boşluk.
  Satırda solda kalın "Sırala" etiketi, yanında menü butonu.
- src/components/SortDropdown.tsx yaz (mümkünse genel kullanıma uygun, options prop'u alsın).
  Seçenekler: "En yeni" (newest), "Popüler" (popular), "En yüksek puan" (top).
- Buton: chip biçimi (rounded-full, beyaz, şeker gölgesi, px-[18px] py-[10px], font-body 800),
  metin seçili seçenek (örn. "En yeni") + sağda chevron (açılınca 180° döner).
- Panel: butonun altında (top-14), absolute, w-[250px], beyaz, rounded-[26px], p-2,
  gölge: 0 6px 0 #F2C6D0, 0 0 0 2px #F2C6D0. Üstündeki kartların ve çiplerin üzerinde
  görünsün (z-index). Hiçbir üst öğe tarafından kırpılmasın (gerekirse portal kullan ve
  butonun konumuna hizala). Mobilde taşmasın: max-w-[calc(100vw-32px)].
- Seçenek satırı: yükseklik 46px, rounded-full, px-[18px], font-body 800, flex justify-between.
  Hover: cream zemin. Seçili: butter (#FFE9A3) zemin + sağda ink renkli tik ikonu (lucide Check).
- Davranış ve erişilebilirlik (ARIA listbox/combobox deseni):
  * Buton: aria-haspopup="listbox", aria-expanded, aria-controls.
  * Panel role="listbox" aria-label="Sıralama"; satırlar role="option" aria-selected,
    aria-activedescendant ile aktif satır.
  * Klavye: Enter / Space / ArrowDown butonda menüyü açar; ArrowUp/ArrowDown aktif satırı
    değiştirir (sonda başa dönmez, durur); Home/End ilk/son; Enter seçer ve kapatır;
    Esc kapatır ve odak butona döner; Tab menüyü kapatır. Dışarı tıklayınca kapanır.
  * Seçim yapılınca URL'de sort güncellenir ve page=1'e sıfırlanır (mevcut mantık).
  * Açılış/kapanış 150ms fade; prefers-reduced-motion'da animasyon yok.
  * Odak halkası (3px tomato) görünür, dokunma alanı en az 44px.
- Projede public sayfalarda başka native <select> varsa onları da bu bileşenle değiştir
  (form sayfaları hariç, orası 3. adımda ele alınacak) ve ne bulduğunu raporla.

# 4. Kart ızgarası
- grid, auto-fit minmax(280px, 1fr), gap-7. Kart: beyaz, rounded-[28px], p-3.5, şeker gölgesi.
- Görsel: aspect-[4/3] rounded-[20px]; cover_thumb → orijinal kapak → kategori ikonlu pastel
  yer tutucu (onError zinciri). Altında kategori rozeti, başlık (font-display 22px,
  line-clamp-2), en altta (mt-auto) süre · zorluk ve puan ("4,8 · 12 oy" veya "Henüz puan yok").
- Sonuç yoksa: Cookie ikonu + "Bu aramayla tarif bulamadık. Başka bir kelime dene."
  Sayfalama: yuvarlak, pastel butonlar (seçili sayfa tomato dolgu, beyaz yazı), 44px dokunma alanı.

# 5. Kurallar ve doğrulama
- SortDropdown'ı ve sayfa düzenini tasarım skill'ine de işle.
- npx tsc --noEmit ve npm run build çalıştır, hataları düzelt.
- Değişen dosyaları listele ve şunları nasıl test edeceğimi yaz: menünün köşelerinin yuvarlak
  olması, mouse ile ve sadece klavye ile kullanım, seçimden sonra URL'de sort ve page=1,
  dışarı tıklama ve Esc, panelin kartların üstünde görünmesi ve kırpılmaması, sıralama
  satırının çiplere yeterince uzak olması, 375px mobil görünüm, ekran okuyucu etiketleri,
  başlıktaki tarif sayısı.
```

---

## 2) Tarif detay sayfası (/tarif/:slug)

```
Tatlı Mutfak tasarım skill'ini kullan.

# Amaç
Tarif detay sayfası şu an kötü görünüyor: kapak fotoğrafı ve video sayfayı kaplayacak kadar
büyük. Sayfayı yeniden düzenliyoruz: fotoğraf başlığın yanında makul boyda, video ayrı ve
sınırlı genişlikte bir kartta, malzemeler ve adımlar okunaklı iki sütunda.

# Sınırlar
Sadece görünüm. Backend, API, tipler ve mevcut davranışlar (lightbox, puan verme, yorum
yazma ve yanıtlama, düzenleme bağlantısı, 404, skeleton, SEO başlıkları, view_count) AYNEN
kalsın. Önce kısa bir plan yaz, sonra uygula.

# 1. Üst bölüm (hero)
Esnek ızgara: flex flex-wrap gap-10 items-center. İki sütun:
- Sol: fotoğraf kutusu flex-[0_1_460px], aspect-[4/3], rounded-[28px], şeker gölgesi, overflow
  hidden, img object-cover (cover_thumb DEĞİL, sayfa görseli için orta boy: mevcut kapak;
  lightbox orijinali açsın). Sağ alt köşede 44px koyu (ink) yuvarlak büyütme butonu
  (mevcut lightbox, ZoomIn ikonu). Kapak yoksa kategori ikonu (140px) pastel zeminde, buton yok.
  Eski büyük görsel kurallarını (16:10, max-h-[460px] vb.) KALDIR.
- Sağ: flex-[1_1_320px]:
  * kategori rozeti (pastel, tıklayınca /tarifler?category=<slug>)
  * h1 font-display, clamp(30px, 5vw, 46px), leading-tight
  * açıklama 18px leading-relaxed
  * "Paylaşan <b>isim</b> · 2 gün önce" (muted)
  * üç bilgi kutusu (rounded-[20px], px-[18px] py-[10px]; üstte küçük muted etiket, altta
    kalın 18px değer): Süre (butter, hazırlık+pişirme toplamı, örn. "30 dk"), Porsiyon (mint,
    "4 kişilik"), Zorluk (lilac, Kolay/Orta/Zor). Veri yoksa o kutuyu gösterme.
  * puan satırı: 5 çerez ikonu (ortalamaya göre dolu/boş, yarım değerleri yuvarla), kalın
    ortalama ("4,8"), "· 12 oy"; yoksa "Henüz puan yok". Yanında "Puan ver" chip butonu
    (beyaz, şeker gölgeli): tıklayınca sayfadaki mevcut RatingInput alanına yumuşakça kaydırır
    (reduced-motion'da anında) ve ilk çereze odaklanır.

# 2. Video bölümü (sadece video varsa)
- Başlık "Videolu anlatım" (font-display 28px).
- Kart: max-w-[760px], beyaz, rounded-[28px], p-3.5, şeker gölgesi (sola yaslı, ortalama yok).
  İçinde aspect-video rounded-[20px] siyah/ink zeminli kutu; <video controls
  preload="metadata" playsInline poster={kapak}> w-full h-full object-contain.
  Kart ASLA 760px'i geçmesin; dar ekranda tam genişlik. Video lightbox'a girmesin.
- Alt metin yok; video yüklenemezse "Video yüklenemedi" mesajı (berry).

# 3. Malzemeler ve yapılış
Esnek satır: flex flex-wrap gap-7 items-start.
- Malzemeler kartı: flex-[0_1_340px], butter (#FFE9A3) zemin, rounded-[28px], p-6, şeker
  gölgesi; ≥1024px'te sticky top-6. Başlık "Malzemeler" (font-display 26px). Liste: her satırda
  gerçek bir checkbox (18px yuvarlak, beyaz, 3px #E3A862 çerçeve, işaretlenince dolu) ve
  etiket; işaretlenince metin üstü çizilir ve soluklaşır. Sadece yerel durum, kayıt tutulmaz.
  Klavye ve ekran okuyucu ile kullanılabilsin (label for).
- Yapılış kartı: flex-[1_1_420px], beyaz, rounded-[28px], p-6, şeker gölgesi. Başlık
  "Yapılışı". Numaralı <ol>: her adımda solda 40px tomato daire içinde beyaz numara
  (font-display 20px), sağda 17px leading-relaxed metin, adımlar arası gap-[18px].
- Mobilde malzemeler üstte, adımlar altta, sticky yok.

# 4. Yorumlar
Beyaz kart, p-6, şeker gölgesi, başlık "Yorumlar (n)". Yorum formu bir satırda (wrap): isim
(200px), yorum alanı (esnek) ve tomato "Gönder" butonu. Yorumlar: solda 44px renkli baş harf
avatarı (isimden türetilen pastel renk), isim kalın, göreli zaman muted, metin altında.
Yanıtlar girintili, tek seviye. Mevcut RatingInput, CommentForm, CommentList mantığı ve
"Rapor et" yer tutucusu aynen kalsın, sadece kartın içine bu düzenle otursun.

# 5. Diğer
- "Bu tarif senin mi? Düzenle veya sil" bağlantısı sayfanın en altında, sakin bir muted
  metin bağlantısı olarak kalsın.
- 404 ve skeleton ekranları aynı dili kullansın (skeleton: sol 4:3 pastel kutu, sağda satırlar).
- Hiçbir genişlikte (320-1440px) yatay kaydırma çıkmasın.

# 6. Kurallar ve doğrulama
- Yeni düzeni (hero ölçüleri, video kartı sınırı, bilgi kutuları, checkbox'lı malzemeler)
  tasarım skill'ine işle.
- npx tsc --noEmit ve npm run build çalıştır, hataları düzelt.
- Değişen dosyaları listele ve şunları nasıl test edeceğimi yaz: fotoğraf ve videonun artık
  ekranı kaplamaması (1280px'te fotoğraf ~460px, video ~760px), lightbox hâlâ çalışıyor,
  videosuz ve kapaksız tarif, 0 puanlı tarif, "Puan ver" butonu, malzeme işaretleme (mouse ve
  klavye), yorum yazma ve yanıtlama, 375px mobil görünüm (sıra: fotoğraf, başlık, bilgiler,
  video, malzemeler, adımlar, yorumlar), olmayan slug 404.
```

---

## 3) Tarif ekleme ve düzenleme formları (/tarif-ekle ve /tarif/:slug/duzenle)

```
Tatlı Mutfak tasarım skill'ini kullan.

# Amaç
Tarif ekleme ve düzenleme formlarını Tatlı Mutfak diline geçiriyoruz: bölümlere ayrılmış
beyaz kartlar, yuvarlak seçim butonları, kesik çizgili yükleme alanları, yuvarlak silme
butonları. Başarı ekranındaki düzenleme kodu kutusu ve düzenleme sayfasının kod giriş adımı
da aynı dile uysun.

# Sınırlar
Sadece görünüm. Doğrulama (zod), dosya kontrolleri, honeypot, yükleme ilerlemesi ve iptal,
sayfadan ayrılma uyarısı, hata eşlemeleri (422/413/429), token akışı (bir kez gösterme,
kopyala, indir, "hatırla" kutusu varsayılan kapalı), silme modalı ve ortak
RecipeFormFields yapısı AYNEN kalsın. Önce kısa bir plan yaz, sonra uygula.

# 1. Genel düzen
- İçerik ortalı, max-w-[820px]. Üstte h1 (font-display 44px): ekleme sayfasında
  "Tarifini paylaş", düzenlemede "Tarifini düzenle"; altında 18px açıklama ("Mutfağından bir
  lezzet göster, herkes denesin.").
- Her bölüm ayrı beyaz kart: rounded-[28px], p-6, şeker gölgesi, kartlar arası gap-6, kart
  başlığı font-display 26px.
- Input ve textarea: cream (#FFF4EC) zemin, rounded-[18px], px-4 py-3, 16px, kenarlıksız;
  odakta 3px tomato halka. Etiketler üstte, 15px kalın. Hata mesajı alanın hemen altında,
  berry renkte (ikonla birlikte). Her input'un etiketi <label for> ile bağlı olsun.

# 2. Bölümler
1) "Tarifin adı ve anlatımı": tarif adı (karakter sayacı), kısa açıklama (textarea, 3 satır,
   resize yok, sayaç), Kategori seçimi, Zorluk seçimi, ve yan yana (wrap) üç sayı alanı:
   Hazırlık (dk), Pişirme (dk), Porsiyon.
   - Kategori ve Zorluk artık chip grubu (select yerine): role="radiogroup" + aria-label,
     her chip role="radio" aria-checked; ok tuşlarıyla gezinme, odak halkası. Kategori
     chip'leri kategorinin pastel rengini kullanır (categoryTheme), zorluk: Kolay mint,
     Orta butter, Zor bubblegum. Seçili chip'te inset 3px ink çerçeve. Chip: rounded-full,
     px-[18px] py-[10px], font-body 800, dokunma alanı 44px.
2) "Fotoğraf ve video": iki yükleme alanı yan yana (flex-wrap, mobilde alt alta):
   - Kutu: border-[3px] border-dashed (renk line #F2C6D0), rounded-3xl, cream zemin, p-6,
     metin ortalı. Üstte font-display 20px başlık, altında 14px muted ipucu.
     Kapak: "Kapak fotoğrafı seç" / "jpeg, png, webp · en fazla 5 MB".
     Video: "Video ekle (isteğe bağlı)" / "mp4, webm · en fazla 100 MB".
   - Tıklayınca dosya seçici açılır (gerçek <button> + gizli input), ayrıca sürükle-bırak
     desteği; sürüklerken kutu vurgulansın (tomato kesik çizgi, pastel zemin).
   - Dosya seçilince kutu içinde önizleme: kapak için küçük görsel (aspect-[4/3], tıklayınca
     mevcut lightbox) ve "Değiştir" / "Kaldır" butonları; video için dosya adı + boyut
     (formatBytes) ve "Kaldır". Düzenlemede mevcut kapak/video aynı biçimde görünür
     ("Videoyu kaldır" mevcut remove_video akışını kullanır).
   - Yükleme sırasında ilerleme çubuğu: rounded-full, 12px yüksekliğinde, dolgu tomato,
     yüzde metni ve "İptal" butonu (mevcut mantık).
3) "Malzemeler": her satırda solda 34px butter daire içinde numara, esnek input, sağda 44px
   bubblegum yuvarlak silme butonu (× ikonu, aria-label "Malzeme 2'yi sil") ve yukarı/aşağı
   taşıma butonları (mevcut işlev; küçük, 44px dokunma alanı, aria-label'lı). Altında butter
   chip buton "+ Malzeme ekle". En az 1, en fazla 50 satır kuralı aynen.
4) "Yapılışı": malzemelerle aynı satır düzeni, input yerine metin alanı (2 satır, içerik
   uzadıkça büyüsün), "+ Adım ekle". Numaralar adımları otomatik sıralar.
5) Gönder satırı: büyük birincil buton (px-9 py-4, 19px) "Tarifi paylaş" (düzenlemede
   "Değişiklikleri kaydet") ve yanında muted metin: "Üyelik gerekmez. Sonunda düzenleme kodunu
   saklamayı unutma." (düzenlemede bu metin yok). Gönderirken buton "Yükleniyor..." olur.

# 3. Başarı ekranı (EditTokenSuccess)
- Üstte kutlama: büyük Donut ikonu + "Tarifin yayında!" (font-display 36px).
- Düzenleme kodu kutusu: butter zemin, rounded-[28px], p-6, şeker gölgesi. İçinde uyarı metni
  (aynı), kodu gösteren beyaz rounded-2xl kutu (monospace, kırılabilir, seçilebilir), altında
  "Kopyala" (tomato birincil) ve "Dosya olarak indir" (saffron ikincil) butonları; "Kopyalandı"
  geri bildirimi aria-live ile duyurulsun.
- "Bu tarayıcıda hatırla" kutusu (varsayılan KAPALI) ve "Kodu kaydettim" onay kutusu (mevcut
  mantık: onay olmadan "Tarifini gör" çıkmaz). Kod URL'e, konsola ve başlığa yazılmaz.

# 4. Düzenleme sayfası ek ekranları
- Kod giriş adımı: tek kart (max-w-[520px] ortalı), başlık "Düzenleme kodunu gir", büyük input,
  "Devam" butonu; hatada "Kod hatalı veya tarif bulunamadı." (berry), 429'da saniye sayacı.
- "Tehlikeli bölge": en altta, berry (#8E2C48) tonlarında sade bir kart (çerçeve 2px berry,
  zemin beyaz); eğlenceli pastel kullanma, uyarı net olsun. Silme modalı aynı dilde
  (beyaz kart, rounded-[28px], berry silme butonu), davranışı aynen kalsın.

# 5. Mobil ve erişilebilirlik
Tek sütun, chip'ler sarılır, yükleme kutuları alt alta, tüm dokunma alanları en az 44px,
hiçbir genişlikte yatay kaydırma yok. Odak halkası her yerde görünür, hata mesajları
aria-describedby ile bağlı, hatalı alan aria-invalid.

# 6. Kurallar ve doğrulama
- Form dilini (kart yapısı, chip grupları, yükleme alanları, başarı kutusu) tasarım skill'ine
  işle.
- npx tsc --noEmit ve npm run build çalıştır, hataları düzelt.
- Değişen dosyaları listele ve şunları nasıl test edeceğimi yaz: tarif ekleme (sadece kapakla,
  kapak + video), sürükle-bırak, yanlış dosya türü ve büyük dosya uyarıları, malzeme/adım
  ekle-sil-taşı, kategori ve zorluk seçimini klavyeyle yapma, eksik alan hataları, ilerleme
  çubuğu ve iptal, başarı ekranında kopyala / indir / hatırla / onay akışı, düzenleme sayfasında
  kod girişi ve mevcut verilerin dolu gelmesi, kapak değiştirme, videoyu kaldırma, silme
  modalı, 375px mobil görünüm.
```

---

## Bu üçünden sonra kalanlar

1. ~~Rapor sistemi ve admin paneli~~ (yapıldı)
2. ~~Yarım kalan silme testi~~ (yapıldı — `RecipeHardDelete` + `backend/scripts/test-recipe-delete.php`)
3. ~~Arama düzeltmesi ("ıspanak" / "ispanak")~~ (yapıldı — `Text::turkishFold`)
4. ~~Test tariflerinin temizliği~~ (yapıldı — `backend/scripts/cleanup-test-recipes.php`)

Ek (yapıldı): sesli arama + form/yorum sesli yazdırma; nav **Tarif Ekle**, formda **Paylaş**.
