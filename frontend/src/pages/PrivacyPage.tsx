import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { isSitePlaceholder, site } from '@/config/site'

function FieldValue({ value }: { value: string }) {
  return (
    <span
      className={
        isSitePlaceholder(value)
          ? 'font-extrabold text-tomato'
          : 'font-extrabold text-ink'
      }
    >
      {value}
    </span>
  )
}

export function PrivacyPage() {
  const hasAddress = site.postalAddress.trim() !== ''
  const emailHref = isSitePlaceholder(site.contactEmail)
    ? undefined
    : `mailto:${site.contactEmail}`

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
          hukuki danışmanlık yerine geçmez; işletmeci ve saklama alanları{' '}
          <code className="text-sm">frontend/src/config/site.ts</code> içinden
          yönetilir.
        </p>
      </header>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          1. Veri sorumlusu
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink">
          <li>
            Ad / unvan: <FieldValue value={site.operatorName} />
          </li>
          {hasAddress ? (
            <li>
              Adres: <FieldValue value={site.postalAddress} />
            </li>
          ) : null}
          <li>
            E-posta:{' '}
            {emailHref ? (
              <a
                href={emailHref}
                className="font-extrabold text-tomato underline underline-offset-2"
              >
                {site.contactEmail}
              </a>
            ) : (
              <FieldValue value={site.contactEmail} />
            )}
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          2. İşleme amacı
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Hesap ile tarif paylaşımı, yorum ve puanlama, kötüye kullanımın
          önlenmesi (rate limit, otomatik gizleme), güvenlik olaylarının
          izlenmesi ve site işletiminin sürdürülmesi.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          3. İşlenen veriler (gerçek durum)
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>
            <strong>Kullanıcı hesabı</strong>: kullanıcı adı (ASCII), e-posta
            (şifre sıfırlama) ve şifre özeti (<code>password_hash</code>,
            Argon2id / bcrypt). Sıfırlama jetonu sunucuda yalnızca hash olarak
            tutulur (kısa ömürlü). Hesap silme:{' '}
            <Link to="/hesabim" className="font-extrabold text-tomato underline">
              Hesabım
            </Link>{' '}
            sayfasından şifre onayı ile.
          </li>
          <li>
            <strong>Oturum</strong>: HttpOnly çerezde oturum kimliği; sunucuda
            kimliğin SHA-256 özeti, CSRF jetonu, mutlak (~14 gün) ve boşta (~7
            gün) süre. Çıkış veya hesap silmede oturumlar silinir.
          </li>
          <li>
            <strong>Tarif / yorum içeriği</strong> ve isteğe bağlı takma ad
            (yazar adı): sunucuda saklanır. Tarifler hesap sahibine (
            <code>user_id</code>) bağlanır; düzenleme/silme yalnızca sahip
            oturumu veya yönetici ile. Yorum / puan / rapor v1’de anonimdir (
            <code>comments.user_id</code> kullanılmaz).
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
            <code>uploads/</code> alanında. Hesap veya tarif silinince ilişkili
            medya kaldırılır.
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
            <FieldValue value={site.accessLogRetention} />
          </li>
          <li>
            <strong>Cloudflare</strong> kullanılıyorsa Cloudflare kendi trafik /
            güvenlik kaydını tutar (bizim DB/hash alanlarından bağımsız);
            politikaları ayrıca geçerlidir.{' '}
            <FieldValue value={site.cloudflareUsage} />
          </li>
          <li>
            <strong>Tarayıcı depolaması (zorunlu işlevsel)</strong>: oturum
            çerezi (HttpOnly), bellek içi CSRF jetonu, isteğe bağlı yorumcu adı,
            admin oturum jetonu (sessionStorage). Ayrı pazarlama çerezi
            kullanılmaz; çerez bannerı gerekip gerekmediği konusunda iddia yok —
            hukuki danışmanlık alın.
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
          <FieldValue value={site.hostingProvider} />. Google Fonts kullanılmaz;
          fontlar kendi sunucudan yüklenir.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          5. Saklama süresi
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>
            <strong>Hesap</strong>: siz silene veya yönetici kapatana (
            <code>is_disabled</code>) kadar. Hesap silinince kullanıcı satırı,
            oturumlar ve sahip olunan tarifler + medya kalıcı silinir.
          </li>
          <li>
            Tarif / yorum içeriği ve medya: silinene veya yönetici kaldırana
            kadar; yasal yükümlülük:{' '}
            <FieldValue value={site.contentLegalRetention} />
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
            <FieldValue value={site.appSecurityLogRetention} />
          </li>
          <li>
            Web sunucusu erişim logları (IP’li): logrotate —{' '}
            <FieldValue value={site.webAccessLogRetention} />
          </li>
          <li>
            Cloudflare logları (varsa): sağlayıcı politikası —{' '}
            <FieldValue value={site.cloudflareLogPolicy} />
          </li>
          <li>
            Tarayıcıdaki yorumcu adı / admin jetonu: siz silene kadar veya
            tarayıcı verisi temizlenene kadar.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          6. Haklar
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          KVKK kapsamındaki erişim, düzeltme, silme, itiraz vb. haklarınız için
          başvurun. Hesap ve tariflerinizi{' '}
          <Link to="/hesabim" className="font-extrabold text-tomato underline">
            Hesabım
          </Link>{' '}
          / Tariflerim üzerinden silebilir veya{' '}
          <Link to="/iletisim" className="font-extrabold text-tomato underline">
            iletişim
          </Link>{' '}
          yoluyla başvurabilirsiniz.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          7. Başvuru yolu
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          E-posta:{' '}
          {emailHref ? (
            <a
              href={emailHref}
              className="font-extrabold text-tomato underline underline-offset-2"
            >
              {site.contactEmail}
            </a>
          ) : (
            <FieldValue value={site.contactEmail} />
          )}
          {hasAddress ? (
            <>
              {' '}
              · Adres: <FieldValue value={site.postalAddress} />
            </>
          ) : null}
        </p>
      </section>
    </article>
  )
}
