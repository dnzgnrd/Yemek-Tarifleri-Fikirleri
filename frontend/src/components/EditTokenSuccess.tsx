import { Check, Download, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Donut } from '@/components/icons/FoodIcons'
import { rememberEditToken } from '@/lib/editTokenStorage'

interface EditTokenSuccessProps {
  slug: string
  title: string
  editToken: string
  onAcknowledgedChange?: (ok: boolean) => void
}

export function EditTokenSuccess({
  slug,
  title,
  editToken,
  onAcknowledgedChange,
}: EditTokenSuccessProps) {
  const [copied, setCopied] = useState(false)
  const [remember, setRemember] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)

  useEffect(() => {
    onAcknowledgedChange?.(acknowledged)
  }, [acknowledged, onAcknowledgedChange])

  useEffect(() => {
    if (!remember) return
    rememberEditToken(slug, editToken)
  }, [remember, slug, editToken])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(editToken)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  function handleDownload() {
    const safe = title
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9ğüşıöç\-]+/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    const filename = `${safe || 'tarif'}-duzenleme-kodu.txt`
    const blob = new Blob(
      [
        `Tarif: ${title}\n`,
        `Slug: ${slug}\n`,
        `Düzenleme kodu: ${editToken}\n`,
        '\nBu kodu saklayın. Kaybederseniz tarifi düzenleyemez veya silemezsiniz.\n',
      ],
      { type: 'text/plain;charset=utf-8' },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="mx-auto max-w-[820px] space-y-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <Donut size={88} className="size-[88px]" />
        <h1 className="font-display text-[36px] font-semibold text-ink">
          Tarifin yayında!
        </h1>
        <p className="max-w-lg text-lg text-ink-muted">
          Düzenleme kodunu şimdi kaydet — bir daha gösterilmeyecek.
        </p>
      </header>

      <div
        className="space-y-4 rounded-[28px] bg-butter p-6 shadow-candy"
        role="status"
      >
        <p className="text-sm font-extrabold text-ink">
          Bu kodu sakla. Tarifini sonradan düzenlemek veya silmek için gerekli.
          Kaybedersen geri getiremeyiz.
        </p>
        <p className="break-all rounded-2xl bg-paper px-4 py-3 font-mono text-sm text-ink select-all">
          {editToken}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-tomato px-6 py-3 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            {copied ? <Check className="size-4" aria-hidden /> : null}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-saffron px-6 py-3 text-sm font-extrabold text-ink shadow-btn-secondary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <Download className="size-4" aria-hidden />
            Dosya olarak indir
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {copied ? 'Kopyalandı' : ''}
        </p>
      </div>

      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          className="mt-1 size-[18px] rounded border-[3px] border-[#E3A862]"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
        />
        <span>Bu tarayıcıda hatırla (varsayılan kapalı)</span>
      </label>

      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          className="mt-1 size-[18px] rounded border-[3px] border-[#E3A862]"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
        <span>Kodu kaydettim</span>
      </label>

      {acknowledged ? (
        <Link
          to={`/tarif/${slug}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-tomato px-7 py-3 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          Tarifini gör
          <ExternalLink className="size-4" aria-hidden />
        </Link>
      ) : (
        <p className="text-sm text-ink-muted">
          Devam etmek için kodu kaydettiğini onayla.
        </p>
      )}
    </section>
  )
}
