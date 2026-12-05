import { useState, type FormEvent } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { ApiRequestError } from '@/lib/api'
import { createReport, REPORT_REASON_OPTIONS, type ReportReasonCode } from '@/lib/reports'

const CONTACT_EMAIL_PLACEHOLDER = '[DOLDUR]'

function extractSlug(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    const u = trimmed.includes('://') ? new URL(trimmed) : new URL(trimmed, window.location.origin)
    const m = u.pathname.match(/\/tarif\/([a-z0-9]+(?:-[a-z0-9]+)*)/i)
    return m?.[1] ?? null
  } catch {
    const m = trimmed.match(/tarif\/([a-z0-9]+(?:-[a-z0-9]+)*)/i)
    return m?.[1] ?? null
  }
}

export function ContactPage() {
  const [recipeUrl, setRecipeUrl] = useState('')
  const [reason, setReason] = useState<ReportReasonCode>('telif')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleReport(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    const slug = extractSlug(recipeUrl)
    if (!slug) {
      setError('Geçerli bir tarif bağlantısı gir (ör. /tarif/mercimek-corbasi).')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch(`/api/recipes/${encodeURIComponent(slug)}`)
      if (!res.ok) {
        throw new ApiRequestError('Tarif bulunamadı. Bağlantıyı kontrol et.', res.status)
      }
      const recipe = (await res.json()) as { id?: number }
      if (!recipe.id) {
        throw new Error('Tarif id yok')
      }
      const noteParts = [
        note.trim(),
        email.trim() ? `İletişim: ${email.trim()}` : '',
      ].filter(Boolean)
      await createReport({
        target_type: 'recipe',
        target_id: recipe.id,
        reason,
        note: noteParts.join(' — ') || undefined,
      })
      setMessage('Bildirimin alındı. Teşekkürler.')
      setRecipeUrl('')
      setNote('')
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message)
      } else {
        setError(
          'Rapor gönderilemedi. Aşağıdaki e-posta ile de yazabilirsin.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const mailto = `mailto:${CONTACT_EMAIL_PLACEHOLDER === '[DOLDUR]' ? 'ornek@example.com' : CONTACT_EMAIL_PLACEHOLDER}?subject=${encodeURIComponent('Tarifler — içerik bildirimi')}&body=${encodeURIComponent(`Tarif: ${recipeUrl}\nSebep: ${reason}\nNot: ${note}\nE-posta: ${email}`)}`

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
          <span className="font-extrabold text-tomato">[DOLDUR]</span>
        </p>
        <p className="text-sm text-ink">
          Adres: <span className="font-extrabold text-tomato">[DOLDUR]</span>
        </p>
      </section>

      <section className="space-y-4 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Bir içeriği bildir
        </h2>
        <p className="text-sm text-ink-muted">
          Telif, spam veya uygunsuz içerik için. Bildirim mevcut rapor
          sistemine gider (<code>POST /api/reports</code>). Alternatif:{' '}
          <a href={mailto} className="font-extrabold text-tomato underline">
            e-posta ile yaz
          </a>{' '}
          (adres <span className="font-extrabold text-tomato">[DOLDUR]</span>).
        </p>

        <form className="space-y-3" onSubmit={(e) => void handleReport(e)}>
          <label className="block text-[15px] font-extrabold text-ink" htmlFor="report-url">
            Tarif bağlantısı
          </label>
          <input
            id="report-url"
            value={recipeUrl}
            onChange={(e) => setRecipeUrl(e.target.value)}
            placeholder="https://…/tarif/mercimek-corbasi"
            className="w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-tomato"
            required
          />

          <fieldset>
            <legend className="text-[15px] font-extrabold text-ink">Sebep</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {REPORT_REASON_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setReason(opt.code)}
                  className={[
                    'inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-extrabold',
                    reason === opt.code
                      ? 'bg-butter text-ink shadow-[inset_0_0_0_3px_#4A2A2F]'
                      : 'bg-cream text-ink',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block text-[15px] font-extrabold text-ink" htmlFor="report-email">
            İletişim e-postan (isteğe bağlı)
          </label>
          <input
            id="report-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-tomato"
          />

          <label className="block text-[15px] font-extrabold text-ink" htmlFor="report-note">
            Not (isteğe bağlı)
          </label>
          <textarea
            id="report-note"
            rows={3}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full resize-none rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-tomato"
          />

          {error ? (
            <p className="text-sm font-bold text-berry" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="text-sm font-bold text-ink" role="status">
              {message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-tomato px-5 py-2 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60"
          >
            {submitting ? 'Gönderiliyor…' : 'Bildirimi gönder'}
          </button>
        </form>
      </section>

      <p className="text-center text-sm">
        <Link to="/gizlilik" className="font-extrabold text-tomato underline">
          Gizlilik
        </Link>
        {' · '}
        <Link to="/kullanim-kosullari" className="font-extrabold text-tomato underline">
          Kullanım koşulları
        </Link>
      </p>
    </article>
  )
}
