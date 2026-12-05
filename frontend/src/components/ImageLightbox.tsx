import { X, ZoomIn } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useFocusTrap } from '@/hooks/useFocusTrap'

const FADE_MS = 150

interface ImageLightboxProps {
  open: boolean
  onClose: () => void
  src: string
  title: string
  caption?: string
}

export function ImageLightbox({
  open,
  onClose,
  src,
  title,
  caption,
}: ImageLightboxProps) {
  const labelId = useId()
  const captionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  const handleClose = useCallback(() => {
    onClose()
  }, [onClose])

  useFocusTrap({
    open: mounted && open,
    containerRef: panelRef,
    initialFocusRef: closeRef,
    onEscape: handleClose,
  })

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (open) {
      setMounted(true)
      setStatus('loading')
      if (reduce) {
        setVisible(true)
        return
      }
      const frame = window.requestAnimationFrame(() => setVisible(true))
      return () => window.cancelAnimationFrame(frame)
    }

    setVisible(false)
    if (reduce) {
      setMounted(false)
      setStatus('loading')
      return
    }
    const timer = window.setTimeout(() => {
      setMounted(false)
      setStatus('loading')
    }, FADE_MS)
    return () => window.clearTimeout(timer)
  }, [open, src])

  if (!mounted) return null

  return (
    <div
      className={[
        'fixed inset-0 z-[60] flex flex-col items-center justify-center bg-ink/85 transition-opacity duration-150 motion-reduce:transition-none',
        'pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]',
        visible ? 'opacity-100' : 'opacity-0',
      ].join(' ')}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        aria-describedby={caption ? captionId : undefined}
        className="relative flex max-h-full w-full max-w-[min(95vw,100%)] flex-col items-center px-1"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          aria-label="Kapat"
          onClick={handleClose}
          className="absolute right-0 top-0 z-10 flex size-11 shrink-0 items-center justify-center rounded-full bg-paper text-ink shadow-md focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          <X className="size-5" aria-hidden />
        </button>

        <h2 id={labelId} className="sr-only">
          {title} fotoğrafı
        </h2>

        {/* Üst boşluk (kapat) + caption + güvenli alanlar için ~9rem bırak */}
        <div className="mt-12 flex min-h-0 w-full flex-1 items-center justify-center sm:mt-10">
          {status === 'loading' ? (
            <div
              className="aspect-[4/3] w-full max-w-lg animate-pulse rounded-2xl bg-peach motion-reduce:animate-none"
              aria-busy="true"
              aria-label="Yükleniyor"
            />
          ) : null}
          {status === 'error' ? (
            <p
              className="rounded-2xl bg-paper px-6 py-8 text-center font-extrabold text-berry"
              role="alert"
            >
              Fotoğraf yüklenemedi
            </p>
          ) : null}
          <img
            key={src}
            src={src}
            alt={title}
            className={[
              'max-h-[calc(100svh-9rem)] max-w-[95vw] rounded-2xl object-contain',
              status === 'ready' ? 'block' : 'pointer-events-none absolute h-px w-px opacity-0',
            ].join(' ')}
            onLoad={() => setStatus('ready')}
            onError={() => setStatus('error')}
          />
        </div>

        {caption ? (
          <p
            id={captionId}
            className="mt-3 max-w-full shrink-0 break-words px-2 text-center text-sm font-extrabold text-paper line-clamp-2"
          >
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  )
}

interface ZoomableImageProps {
  /** Sayfada gösterilen (küçük) sürüm */
  src: string
  /** Lightbox’ta açılacak orijinal; yoksa src kullanılır */
  fullSrc?: string
  alt: string
  title: string
  caption?: string
  className?: string
  imgClassName?: string
  /** Zoom rozeti sınıfları (varsayılan küçük; detayda 44px ink) */
  badgeClassName?: string
  onThumbError?: () => void
}

/** Tıklanınca lightbox açan kapak / önizleme görseli */
export function ZoomableImage({
  src,
  fullSrc,
  alt,
  title,
  caption,
  className,
  imgClassName,
  badgeClassName,
  onThumbError,
}: ZoomableImageProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        aria-label="Fotoğrafı büyüt"
        onClick={() => setOpen(true)}
        className={[
          'group relative block w-full cursor-zoom-in overflow-hidden',
          'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
          className ?? 'rounded-[20px]',
        ].join(' ')}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={imgClassName ?? 'h-full w-full object-cover'}
          onError={onThumbError}
        />
        <span
          className={
            badgeClassName ??
            'pointer-events-none absolute bottom-3 right-3 flex size-9 items-center justify-center rounded-full bg-ink/80 text-paper opacity-90'
          }
          aria-hidden
        >
          <ZoomIn className="size-4" />
        </span>
      </button>
      <ImageLightbox
        open={open}
        onClose={() => setOpen(false)}
        src={fullSrc ?? src}
        title={title}
        caption={caption}
      />
    </>
  )
}
