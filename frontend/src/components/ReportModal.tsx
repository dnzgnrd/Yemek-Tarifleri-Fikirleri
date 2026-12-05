import { useId, useRef, useState, type FormEvent } from 'react'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { ApiRequestError } from '@/lib/api'
import {
  createReport,
  REPORT_REASON_OPTIONS,
  type ReportReasonCode,
  type ReportTargetType,
} from '@/lib/reports'

interface ReportModalProps {
  open: boolean
  targetType: ReportTargetType
  targetId: number
  onClose: () => void
}

export function ReportModal({
  open,
  targetType,
  targetId,
  onClose,
}: ReportModalProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [code, setCode] = useState<ReportReasonCode | null>(null)
  const [note, setNote] = useState('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useFocusTrap({
    open,
    containerRef: panelRef,
    onEscape: () => {
      if (!submitting) onClose()
    },
    escapeDisabled: submitting,
  })

  if (!open) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await createReport({
        target_type: targetType,
        target_id: targetId,
        reason: code ?? undefined,
        note: note.trim() || undefined,
        website,
      })
      setDone(true)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message)
      } else {
        setError('Rapor gönderilemedi. Lütfen tekrar dene.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleClose() {
    if (submitting) return
    setCode(null)
    setNote('')
    setWebsite('')
    setError(null)
    setDone(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) handleClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-[28px] bg-paper p-5 shadow-candy sm:p-6"
      >
        {done ? (
          <>
            <h2 id={titleId} className="font-display text-xl font-semibold text-ink">
              Teşekkürler
            </h2>
            <p id={descId} className="mt-2 text-sm leading-relaxed text-ink-muted">
              Raporun alındı, inceleyeceğiz.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-tomato px-5 py-2 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              Tamam
            </button>
          </>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            <h2 id={titleId} className="font-display text-xl font-semibold text-ink">
              {targetType === 'recipe' ? 'Tarifi rapor et' : 'Yorumu rapor et'}
            </h2>
            <p id={descId} className="mt-2 text-sm leading-relaxed text-ink-muted">
              Kısa bir sebep seçebilirsin. Raporlar gizli incelenir.
            </p>

            <div
              role="radiogroup"
              aria-label="Rapor sebebi"
              className="mt-4 flex flex-wrap gap-2"
            >
              {REPORT_REASON_OPTIONS.map((opt) => {
                const selected = code === opt.code
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setCode(opt.code)}
                    className={[
                      'inline-flex min-h-11 items-center rounded-full px-[18px] py-[10px] text-sm font-extrabold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                      selected
                        ? 'bg-butter text-ink shadow-[inset_0_0_0_3px_#4A2A2F]'
                        : 'bg-cream text-ink hover:bg-line/40',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <label
              htmlFor="report-detail"
              className="mt-4 block text-[15px] font-extrabold text-ink"
            >
              Ek açıklama (isteğe bağlı)
            </label>
            <textarea
              id="report-detail"
              rows={3}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              className="mt-1 w-full resize-none rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato"
            />

            {/* Honeypot */}
            <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
              <label htmlFor="report-website">Website</label>
              <input
                id="report-website"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            {error ? (
              <p className="mt-2 text-sm font-bold text-berry" role="alert">
                {error}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 py-2 text-sm font-extrabold text-ink hover:bg-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-tomato px-5 py-2 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
              >
                {submitting ? 'Gönderiliyor…' : 'Raporu gönder'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
