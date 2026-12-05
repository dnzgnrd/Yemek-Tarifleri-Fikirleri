import { useNavigate } from 'react-router-dom'

interface BackButtonProps {
  /** Geçmiş yoksa gidilecek yol */
  fallback?: string
  className?: string
}

export function BackButton({
  fallback = '/',
  className = '',
}: BackButtonProps) {
  const navigate = useNavigate()

  function handleBack() {
    const idx = (window.history.state as { idx?: number } | null)?.idx
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1)
      return
    }
    navigate(fallback)
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Geri git"
      className={[
        'inline-flex min-h-11 items-center gap-1 rounded-full px-1 text-sm font-extrabold text-ink-muted underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      ← Geri
    </button>
  )
}
