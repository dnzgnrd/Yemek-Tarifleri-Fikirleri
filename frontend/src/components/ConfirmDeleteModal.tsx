import { useId, useRef } from 'react'
import { useFocusTrap } from '@/hooks/useFocusTrap'

interface ConfirmDeleteModalProps {
  open: boolean
  title: string
  recipeTitle: string
  confirmValue: string
  onConfirmValueChange: (value: string) => void
  onClose: () => void
  onConfirm: () => void
  confirming?: boolean
  error?: string | null
}

export function ConfirmDeleteModal({
  open,
  title,
  recipeTitle,
  confirmValue,
  onConfirmValueChange,
  onClose,
  onConfirm,
  confirming = false,
  error = null,
}: ConfirmDeleteModalProps) {
  const titleId = useId()
  const descId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const canConfirm =
    confirmValue.trim().localeCompare(recipeTitle.trim(), 'tr', {
      sensitivity: 'accent',
    }) === 0

  useFocusTrap({
    open,
    containerRef: panelRef,
    initialFocusRef: inputRef,
    onEscape: onClose,
    escapeDisabled: confirming,
  })

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !confirming) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-[28px] border-2 border-berry bg-paper p-5 shadow-candy sm:p-6"
      >
        <h2 id={titleId} className="font-display text-xl font-semibold text-berry">
          {title}
        </h2>
        <p id={descId} className="mt-2 text-sm leading-relaxed text-ink">
          Bu tarif, videosu, yorumları ve puanları kalıcı olarak silinecek. Geri
          alınamaz.
        </p>
        <label
          className="mt-4 block text-[15px] font-extrabold text-ink"
          htmlFor="delete-confirm-title"
        >
          Onaylamak için tarif başlığını yaz:{' '}
          <span className="font-extrabold">{recipeTitle}</span>
        </label>
        <input
          ref={inputRef}
          id="delete-confirm-title"
          value={confirmValue}
          onChange={(e) => onConfirmValueChange(e.target.value)}
          disabled={confirming}
          autoComplete="off"
          className="mt-1 w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-berry"
        />
        {error ? (
          <p className="mt-2 text-sm font-bold text-berry" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={confirming}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 py-2 text-sm font-extrabold text-ink hover:bg-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canConfirm || confirming}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-berry px-5 py-2 text-sm font-extrabold text-paper hover:bg-berry-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry disabled:cursor-not-allowed disabled:opacity-50"
          >
            {confirming ? 'Siliniyor…' : 'Kalıcı olarak sil'}
          </button>
        </div>
      </div>
    </div>
  )
}
