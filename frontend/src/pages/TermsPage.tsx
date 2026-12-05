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

export function TermsPage() {
  const emailHref = isSitePlaceholder(site.contactEmail)
    ? undefined
    : `mailto:${site.contactEmail}`

  return (
    <article className="mx-auto max-w-3xl space-y-8 pb-10">
      <Helmet>
        <title>Kullanım koşulları | Tarifler</title>
        <meta
          name="description"
          content="Tarifler sitesini kullanırken geçerli temel kurallar."
        />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold text-ink">
          Kullanım koşulları
        </h1>
        <p className="text-base text-ink-muted">
          Tarif eklemek için hesap gerekir; yorum ve puan herkese açıktır.
          Birlikte güzel bir mutfak tutalım. İşletmeci:{' '}
          <FieldValue value={site.operatorName} />. Bu metin taslaktır; hukuki
          danışmanlık alın.
        </p>
      </header>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İçerik ve telif
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Yüklediğiniz tarif, fotoğraf, video ve yorumların telif / kullanım
          hakkına sahip olduğunuzu veya yasal olarak paylaşma yetkiniz olduğunu
          kabul edersiniz. Başkasına ait içeriği izinsiz yüklemeyin.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Yönetici yetkisi
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Site yöneticisi uygunsuz, yanıltıcı, yasadışı veya kurallara aykırı
          içeriği gizleyebilir veya silebilir. Otomatik rapor eşiği aşıldığında
          içerik geçici olarak gizlenebilir; yönetici inceleyip geri açabilir.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İhlalde kapatma
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Tekrarlayan kötüye kullanım, spam veya yasal ihlalde ilgili içerik
          gizlenebilir veya silinebilir; rate limit ve IP türevi hash ile
          erişim kısıtlanabilir. Yönetici hesabı kapatabilir (
          <code>is_disabled</code>); kapalı hesap giriş yapamaz. Kullanıcı kendi
          hesabını{' '}
          <Link to="/hesabim" className="font-extrabold text-tomato underline">
            Hesabım
          </Link>{' '}
          üzerinden silebilir (tarifleri dahil).
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Telif / ihlal bildirimi
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Telif ihlali şüphesinde tarifi veya yorumu sayfadaki &quot;Bildir&quot;
          düğmesiyle (sebep: telif) veya{' '}
          <Link to="/iletisim" className="font-extrabold text-tomato underline">
            iletişim
          </Link>{' '}
          üzerinden e-posta ile bildirebilirsiniz.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İletişim
        </h2>
        <p className="text-sm leading-relaxed text-ink">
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
        </p>
      </section>
    </article>
  )
}
