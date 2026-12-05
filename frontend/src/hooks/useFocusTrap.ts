import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface UseFocusTrapOptions {
  open: boolean
  containerRef: RefObject<HTMLElement | null>
  /** Açılınca odaklanacak öğe; yoksa container içindeki ilk odaklanabilir */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Esc — false döndürürse kapanma engellenir */
  onEscape?: () => void
  /** Escape’i yok say (ör. silme sırasında) */
  escapeDisabled?: boolean
}

/** Modal / lightbox odak tuzağı + body scroll kilidi + odak geri yükleme */
export function useFocusTrap({
  open,
  containerRef,
  initialFocusRef,
  onEscape,
  escapeDisabled = false,
}: UseFocusTrapOptions): void {
  useEffect(() => {
    if (!open) return

    const previouslyFocused = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const frame = window.requestAnimationFrame(() => {
      const initial = initialFocusRef?.current
      if (initial) {
        initial.focus()
        return
      }
      const first = containerRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)[0]
      first?.focus()
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (escapeDisabled) return
        event.preventDefault()
        onEscape?.()
        return
      }
      if (event.key !== 'Tab' || !containerRef.current) return
      const focusable = containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [open, containerRef, initialFocusRef, onEscape, escapeDisabled])
}
