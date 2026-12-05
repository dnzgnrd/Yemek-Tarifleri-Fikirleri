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

export function ContactPage() {
  const emailHref = isSitePlaceholder(site.contactEmail)
    ? undefined
    : `mailto:${site.contactEmail}`

  return (
    <article className="mx-auto max-w-3xl space-y-8 pb-10">
      <Helmet>
        <title>İletişim | Tarifler</title>
        <meta name="description" content="Tarifler ile iletişim ve içerik bildirme." />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold text-ink">
          İletişim
        </h1>
        <p className="text-base text-ink-muted">
          Soruların veya bir lezzet hakkında haberin mi var? Yaz bize.
        </p>
      </header>

      <section className="space-y-2 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">Genel</h2>
        <p className="text-sm text-ink">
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
        </p>
        {site.postalAddress.trim() !== '' ? (
          <p className="text-sm text-ink">
            Adres: <FieldValue value={site.postalAddress} />
          </p>
        ) : null}
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Bir içeriği bildir
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Bir tarifi veya yorumu bildirmek için tarif sayfasındaki &quot;Bildir&quot;
          düğmesini kullan. Başka bir konuda bize e-posta ile ulaşabilirsin.
        </p>
        <p className="text-sm text-ink">
          {emailHref ? (
            <a
              href={emailHref}
              className="font-extrabold text-tomato underline underline-offset-2"
            >
              {site.contactEmail}
            </a>
          ) : (
            <>
              E-posta: <FieldValue value={site.contactEmail} />
            </>
          )}
        </p>
      </section>

      <p className="text-center text-sm">
        <Link to="/gizlilik" className="font-extrabold text-tomato underline">
          Gizlilik
        </Link>
        {' · '}
        <Link
          to="/kullanim-kosullari"
          className="font-extrabold text-tomato underline"
        >
          Kullanım koşulları
        </Link>
      </p>
    </article>
  )
}
