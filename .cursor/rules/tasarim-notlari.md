# Tasarım notları — Tatlı Mutfak

Frontend görünümü için. API / davranışa karışma.

## Renkler (tailwind token adları kalsın, değerler bunlar)

- cream #FFF4EC — sayfa zemini
- paper #FFFFFF — kart / form
- ink #4A2A2F — ana metin
- muted #7A5A5F — ikincil (kremde yeterli kontrast)
- line #F2C6D0 — kenarlık / şeker gölge rengi
- tomato #D6385A — ana vurgu (üstünde beyaz yazı OK)
- tomato-dark #A82A46 — hover / buton alt gölge
- saffron #FFC857 — ikincil buton, puan (üstünde ink)
- olive #3E7B45 — başarı
- berry #8E2C48 — hata / silme

Pasteller (üstlerinde hep ink, beyaz yazma):
peach #FFD9A8, bubblegum #FFC9D4, mint #D7ECC9, sky #CFDDFB, butter #FFE9A3, lilac #E6D5F5

Sayfa zemini cream + puantiye:
background-image: radial-gradient(#FFDCE3 2px, transparent 2.5px); background-size: 30px 30px
Kart / input / form içinde desen yok. Rastgele hex yazma.

## Font

- display: Fredoka 500/600
- body: Nunito 400/700/800
- latin-ext şart (ş ğ ı İ ö ü ç)
- Fraunces / DM Sans kalkacak
- Başlık ~40–64px, bölüm ~28–30px, gövde 16–18px

## Şekil

Kart: rounded-[28px], padding 14px, görsel rounded-[20px], gölge 0 6px 0 #F2C6D0.
Birincil buton: tomato, beyaz yazı, rounded-full, px-7 py-3.5, font 800, gölge 0 4px 0 tomato-dark; basınca 2px in + gölge 2px.
İkincil: saffron, ink yazı, gölge #D9A52B.
Input: beyaz, tek satır rounded-full, çok satır rounded-2xl; odakta 3px tomato halka.
Konteyner max-w-6xl, px-4 / px-8.

## İkonlar — FoodIcons.tsx

Donut, Bowl, PizzaSlice, Cupcake, Cookie, Leaf, TeaCup, Egg, Croissant, Popcorn, Carrot, Fish.
Hepsi { size?, className? }, aria-hidden. Emoji yok.

### categoryTheme.ts (seed slug)

- corbalar → Bowl, peach
- ana-yemekler → PizzaSlice, bubblegum
- tatlilar → Cupcake, lilac
- hamur-isleri → Cookie, butter
- salatalar → Leaf, mint
- icecekler → TeaCup, sky
- kahvaltiliklar → Egg, bubblegum
- diğer → Cookie + pastel döngü (id veya slug)

### CategoryTile

~140px (mobil 112), blob border-radius, pastel, üstte ikon altta bold etiket.
Sırayla hafif rotate (-4 / 3 / -3 / 4). Hover: düz + scale 1.06.
Seçili: 3px ink çerçeve, aria-pressed. Gerçek button.
flex-wrap gap-5 ortalı; yatay scroll çıkmasın (overflow-x clip).

### RecipeCard

Beyaz + şeker gölge, hafif eğim. Kapak varsa gerçek görsel 4:3; yoksa kategori ikonu pastel zeminde.
Video varsa ink rozet + üçgen + "Video".
Kategori hapı pastel + ink. Başlık Fredoka ~24px. Alt: süre · zorluk, puan "4,8 · 12 oy" veya "Henüz puan yok".

RatingInput: yıldız yerine Cookie (dolu/kontur). a11y aynı (radiogroup, oklar).

## Sayfalar

Üst: Donut + Tarifler | + Tarif Paylaş. Layout: `min-h-svh` (vh yedeği), flex-col; main flex-1; footer `py-3 text-sm`.
Ana (/) tek ekran (masaüstü yüksekliklerinde dikey scroll yok): hero/svh clamp’ler, arama `max-w-2xl`, kategoriler md:5×2 / mobil:3 sütun, kutular `clamp(80px,13svh,128px)`. “Tüm tarifleri gör” kompakt; `max-height:639px`’te gizli.
Mevcut arama/filtre/sıralama/sayfa davranışı aynı kalsın.

Detay: kapak/video rounded-20; malzemeler butter sticky kart; adım no tomato daire.
Form / düzenle: max-w-[820px], bölüm kartları rounded-[28px] shadow-candy; kategori/zorluk chip radiogroup (inset seçili); kesik çizgili sürükle-bırak yükleme; başarı Donut + butter kod kutusu; tehlikeli bölge beyaz+berry çerçeve. Silme modal rounded-[28px].

Footer ortalı bold: "Tatlı bir mutfak defteri. Hep birlikte pişiriyoruz."
Boş: Cookie + mesaj + buton. Yükleniyor: pastel skeleton. Hata: berry + Tekrar dene.

## Arama önerisi (RecipeSearchForm)

- Açılış: yalnızca kullanıcı yazınca (≥1 karakter); URL’deki `q` ile gelince menü kapalı.
- Kategori (istemci): kelime başı eşleşme, max 3; `turkishFold` (uzunluk korunur, toLowerCase yok).
- Tarif: `GET /api/recipes/suggest`, 150ms debounce, AbortSignal, staleTime 60s, önceki sonuçlar titremesin; 429 → menü sessiz kapanır.
- Menü: absolute/portal, kutu genişliği, `max-h min(60svh,420px)`, shadow-candy, z yüksek; sayfa yüksekliğini değiştirmez.
- Sıra: Kategoriler → Tarifler (thumb/ikon, mark vurgusu butter) → “tüm sonuçları gör”.
- Klavye/ARIA combobox: oklar, Enter, Esc, Tab, dış tık; aria-live.

## Hareket

150–250ms ease-out. prefers-reduced-motion: reduce → scale/rotate animasyonları kapalı.

## a11y

Pastelde ink. Beyaz yazı sadece tomato / ink üstünde. Kontrast en az 4.5:1.
Tıklama alanı en az 44px, odak halkası kalsın, klavye ile her şey.

## Yapma

Emoji ikon yok. Mor-mavi gradyan / cam / bulanık gölge yok.
Kapak varsa çizimle değiştirme. API/tip/backend dokunma.

## SVG referans (viewBox 0 0 64 64)

Donut:
  circle cx=32 cy=32 r=29 fill=#E3A862
  circle r=24 fill=#F58BA6
  circle r=8 fill=#FFF4EC
  sprinkle rects: beyaz, #FFC857, #8EA7E9

Bowl:
  buhar path stroke #4A2A2F
  gövde #E8795A
  üst ellipse #FFC857

PizzaSlice:
  üçgen #FFC857, kenar #D98B3A, pepperoni #D6385A

Cupcake:
  kağıt #8EA7E9, krem #F58BA6, kiraz #D6385A

Cookie (filled=false iken stroke #E3A862 fill none):
  daire #E3A862, noktalar #6B3A2A

Leaf:
  #7BC47F + damar #4A2A2F

TeaCup:
  buhar, fincan #8EA7E9, kulp, taban #4A2A2F

Egg:
  beyaz oval + sarı #FFC857

## Sayfa akışı (güncel)

- `/` : üst bar, hero, arama formu, Canın ne çekiyor? kutuları, saffron "Tüm tarifleri gör". Kart yok.
- Kategori kutusuna tık → `/tarifler?category=<slug>`
- `/tarifler` : başlıkta 84px pastel daire + ikon (yoksa Donut), h1 + “N tarif bulundu”; arama max-w-[560px]; çipler; altında mt-10 `SortDropdown` (native select yok); auto-fit grid gap-7; pastel sayfalama. q/category/sort/page URL.
- `/?q=&category=` eski linkler → `/tarifler?...`
- Üst bar: Tüm Tarifler + Tarif Paylaş

## İkon / kategori (seed)

Çorbalar Bowl peach · Ana Yemekler PizzaSlice bubblegum · Tatlılar Cupcake lilac · Salatalar Leaf mint · Kahvaltılıklar Egg sky · Hamur İşleri Croissant butter · Atıştırmalıklar Popcorn peach · İçecekler TeaCup bubblegum · Vejetaryen Carrot lilac · Deniz Ürünleri Fish mint.
Cookie sadece puan ve bilinmeyen kategori yedeği. Yan yana / satır altı pastel aynı olmasın.

## Görsel boyut

Kart: aspect-4/3; liste görseli `cover_thumb` → yoksa/hata `coverImageUrl` → kategori ikonu (layout kaymasın). lazy+async. Kart h-full flex-col, başlık font-display 22px line-clamp-2, meta mt-auto. Grid auto-fit minmax(280px,1fr) gap-7.

## SortDropdown

Genel sıralama menüsü (`options` prop). Chip buton + chevron; portal panel rounded-[26px], şeker + 2px line çerçeve; seçili butter + Check. ARIA listbox; oklar uçta durur; Esc/Tab/dış tık kapatır; 150ms fade.
Detay hero: flex-wrap gap-10; kapak flex-[0_1_460px] aspect-4/3 rounded-[28px] şeker gölge (thumb değil, lightbox orijinal); sağda başlık/rozet/bilgi kutuları (butter süre, mint porsiyon, lilac zorluk) + çerez puan + “Puan ver”.
Video: max-w-[760px] kart, aspect-video. Malzemeler butter sticky + checkbox; Yapılışı beyaz numaralı liste. Yorumlar/puan beyaz kart.
Ana kategori kutusu: `clamp(80px, 13svh, 128px)`, ikon %40, etiket `clamp(12px, 1.9svh, 16px)`. Hero `clamp(28px, 6.5svh, 56px)`.

## Lightbox (kapak büyütme)

Ortak: `ImageLightbox` + `ZoomableImage`; odak tuzağı `useFocusTrap` (ConfirmDeleteModal ile paylaşılır).

### Nerede var / yok
- Var: tarif detay kapağı; ekle/düzenle formunda seçilen veya mevcut kapak önizlemesi.
- Yok: liste kartları (kartın tamamı detaya gider); video oynatıcı; kapaksız pastel ikon yer tutucu (buton yok).

### Davranış
- Tetikleyici gerçek `<button type="button">`, aria-label "Fotoğrafı büyüt", `cursor-zoom-in`, sağ alt ZoomIn rozeti (aria-hidden), odak halkası.
- Detayda sayfada thumb (`cover_thumb` varsa), lightbox’ta orijinal `coverImageUrl`.
- Dialog: role=dialog, aria-modal, aria-label/başlık “\<tarif adı\> fotoğrafı”; zemin ink %85; görsel max-w-95vw max-h-85vh object-contain rounded-2xl; altta küçük başlık.
- Kapat: 44×44 X butonu, Esc, zemine tık; görsele tık kapatmaz.
- Odak: açılınca Kapat’a; Tab katmanda kalır; kapanınca tetikleyiciye döner; body scroll kilitli.
- Yüklenirken pastel skeleton; hata: “Fotoğraf yüklenemedi”. Fade 150ms; prefers-reduced-motion’da animasyon yok.
- safe-area-inset; pinch-zoom engellenmez (touch-action kısıtı / user-scalable=no yok).

### CSP / blob önizleme
Üretim CSP `img-src 'self' data: blob:` (form `URL.createObjectURL`). Her object URL dosya değişince ve unmount’ta `URL.revokeObjectURL`.
