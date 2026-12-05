import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'

export function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 pb-10">
      <Helmet>
        <title>Gizlilik | Tarifler</title>
        <meta
          name="description"
          content="Tarifler sitesinde hangi verilerin nasıl işlendiğine dair bilgilendirme."
        />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold text-ink">
          Gizlilik
        </h1>
        <p className="text-base text-ink-muted">
          Tatlı Mutfak defterimizde neyin tutulduğunu açıkça yazıyoruz. Bu metin
          hukuki danışmanlık yerine geçmez; işletmeci bilgileri{' '}
          <span className="font-extrabold text-tomato">[DOLDUR]</span> ile
          işaretlidir.
        </p>
      </header>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          1. Veri sorumlusu
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink">
          <li>
            Ad / unvan: <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
          <li>
            Adres: <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
          <li>
            E-posta:{' '}
            <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          2. İşleme amacı
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Tarif paylaşımı, yorum ve puanlama, kötüye kullanımın önlenmesi (rate
          limit, otomatik gizleme), güvenlik olaylarının izlenmesi ve site
          işletiminin sürdürülmesi.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          3. İşlenen veriler (gerçek durum)
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>
            <strong>Kullanıcı hesabı</strong>: kullanıcı adı + şifre özeti
            (<code>password_hash</code>); oturum çerezi (HttpOnly) ve CSRF
            jetonu. E-posta toplanmaz (v1).
          </li>
          <li>
            <strong>Tarif / yorum içeriği</strong> ve isteğe bağlı takma ad
            (yazar adı): sunucuda saklanır. Yeni tarifler hesap sahibine
            (<code>user_id</code>) bağlanır; eski anonim tarifler için
            düzenleme kodu (legacy) geçerlidir.
          </li>
          <li>
            <strong>HMAC hash’ler</strong> (ham IP tutulmaz; anahtar{' '}
            <code>RATING_SALT</code>):
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <code>rate_limits.client_hash</code> — IP HMAC; rate limit
              </li>
              <li>
                <code>comments.ip_hash</code> — IP HMAC; mükerrer yorum
              </li>
              <li>
                <code>reports.reporter_hash</code> — IP HMAC; mükerrer rapor
              </li>
              <li>
                <code>ratings.voter_hash</code>: puan tekilliği için ziyaretçi{' '}
                <strong>IP adresi + tarayıcı bilgisi (User-Agent)</strong>{' '}
                birleşiminin HMAC-SHA256 özeti; ham IP saklanmaz.
              </li>
            </ul>
          </li>
          <li>
            <strong>Yüklenen görseller / video</strong>: sunucu{' '}
            <code>uploads/</code> alanında.
          </li>
          <li>
            <strong>Puan ve rapor kayıtları</strong>: puan skoru, rapor sebebi /
            notu, open/resolved durumu.
          </li>
          <li>
            <strong>Uygulama güvenlik logları</strong> (<code>App\Log</code>):
            istek id, yöntem, yol, hata sınıfı/mesaj (kısaltılmış); ham IP,
            token, çerez ve istek gövdesi yazılmaz. Dosya: sunucu tarafı log
            (web kökü dışı).
          </li>
          <li>
            <strong>Web sunucusu erişim logları</strong> (Apache/Nginx vb.):
            erişim kayıtları <em>IP adresi içerir</em>; uygulama veritabanından
            ayrıdır. Saklama: logrotate (
            <code>deploy/logrotate.example</code>) — önerilen ~8 hafta; kesin süre:{' '}
            <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
          <li>
            <strong>Cloudflare</strong> kullanılıyorsa Cloudflare kendi trafik /
            güvenlik kaydını tutar (bizim DB/hash alanlarından bağımsız);
            politikaları ayrıca geçerlidir.{' '}
            <span className="font-extrabold text-tomato">
              [DOLDUR — Cloudflare kullanılıyor mu?]
            </span>
          </li>
          <li>
            <strong>Tarayıcı depolaması (zorunlu işlevsel)</strong>: düzenleme
            kodu (edit token), isteğe bağlı yorumcu adı, admin oturum jetonu
            (sessionStorage). Ayrı pazarlama çerezi kullanılmaz; çerez bannerı
            gerekip gerekmediği konusunda iddia yok — hukuki danışmanlık alın.
          </li>
          <li>
            <strong>Sesli arama / yazma</strong>: Web Speech API kullanıldığında
            ses, tarayıcı sağlayıcısının (ör. Google / Apple) tanıma servisine
            gidebilir; sunucumuz bu sesi kaydetmez ve işlemez.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          4. Aktarım
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Barındırma / CDN / e-posta sağlayıcı:{' '}
          <span className="font-extrabold text-tomato">[DOLDUR]</span>. Google
          Fonts kullanılmaz; fontlar kendi sunucudan yüklenir.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          5. Saklama süresi
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>
            Tarif / yorum içeriği ve medya: silinene veya yönetici kaldırana
            kadar; yasal yükümlülük:{' '}
            <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
          <li>
            <strong>Hash alanları (saklama)</strong>:
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <code>rate_limits.client_hash</code> — satır{' '}
                <strong>~2 gün</strong> sonra silinir (
                <code>bin/purge-rate-limits.php</code>)
              </li>
              <li>
                <code>comments.ip_hash</code> — oluşturulmasından{' '}
                <strong>90 gün</strong> sonra NULL’lanır (aynı cron); yorum metni
                kalır
              </li>
              <li>
                <code>reports.reporter_hash</code> — durum{' '}
                <strong>resolved</strong> olunca NULL’lanır (aynı cron; open
                raporlarda hash durur). Hedef hard-delete’te satır silinir
              </li>
              <li>
                <code>ratings.voter_hash</code> — <strong>süresiz</strong> (tarif
                silinince CASCADE; ayrı hash temizliği yok)
              </li>
            </ul>
          </li>
          <li>
            Uygulama güvenlik logları (IP’siz):{' '}
            <span className="font-extrabold text-tomato">[DOLDUR — örn. 30/90 gün]</span>
          </li>
          <li>
            Web sunucusu erişim logları (IP’li): logrotate —{' '}
            <span className="font-extrabold text-tomato">[DOLDUR — örn. ~8 hafta]</span>
          </li>
          <li>
            Cloudflare logları (varsa): sağlayıcı politikası —{' '}
            <span className="font-extrabold text-tomato">[DOLDUR]</span>
          </li>
          <li>
            Tarayıcıdaki edit token / yorumcu adı: siz silene kadar veya tarayıcı
            verisi temizlenene kadar.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          6. Haklar
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          KVKK kapsamındaki erişim, düzeltme, silme, itiraz vb. haklarınız için
          başvurun. Üyelik olmadığı için içerik silme: oluştururken verilen{' '}
          <strong>düzenleme kodu</strong> ile veya{' '}
          <Link to="/iletisim" className="font-extrabold text-tomato underline">
            iletişim
          </Link>{' '}
          yoluyla.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          7. Başvuru yolu
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          E-posta:{' '}
          <span className="font-extrabold text-tomato">[DOLDUR]</span> · Adres:{' '}
          <span className="font-extrabold text-tomato">[DOLDUR]</span>
        </p>
        <p className="text-xs text-ink-muted">
          Not: Kullanıcı hesabı özelliği eklendiğinde bu sayfa güncellenecektir
          (bkz. proje README / TODO).
        </p>
      </section>
    </article>
  )
}
