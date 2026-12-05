import { Mic, MicOff } from 'lucide-react'
import { useId, useRef } from 'react'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'

interface VoiceMicButtonProps {
  /** Alanın güncel değeri (append için dinleme başında okunur) */
  getValue: () => string
  setValue: (value: string) => void
  mode?: 'replace' | 'append'
  maxLength?: number
  disabled?: boolean
  label?: string
  className?: string
  lang?: string
}

function clamp(text: string, maxLength?: number): string {
  if (maxLength == null) return text
  return text.slice(0, maxLength)
}

export function VoiceMicButton({
  getValue,
  setValue,
  mode = 'replace',
  maxLength,
  disabled = false,
  label = 'Sesli yaz',
  className = '',
  lang = 'tr-TR',
}: VoiceMicButtonProps) {
  const liveId = useId()
  const prefixRef = useRef('')

  const { supported, listening, error, clearError, toggle } =
    useSpeechRecognition({
      lang,
      onInterim: (text) => {
        if (mode === 'replace') {
          setValue(clamp(text, maxLength))
          return
        }
        const prefix = prefixRef.current
        const next = prefix
          ? `${prefix}${prefix.endsWith(' ') ? '' : ' '}${text}`
          : text
        setValue(clamp(next, maxLength))
      },
    })

  if (!supported) {
    return (
      <button
        type="button"
        disabled
        title="Bu tarayıcıda sesli yazma yok"
        aria-label="Sesli yazma desteklenmiyor"
        className={[
          'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-cream text-ink-muted opacity-50',
          className,
        ].join(' ')}
      >
        <MicOff className="size-4" aria-hidden />
      </button>
    )
  }

  return (
    <div className="relative inline-flex shrink-0 flex-col items-center">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          clearError()
          if (!listening) {
            prefixRef.current = mode === 'append' ? getValue().trimEnd() : ''
          }
          toggle()
        }}
        aria-pressed={listening}
        aria-label={listening ? 'Dinlemeyi durdur' : label}
        aria-describedby={error ? liveId : undefined}
        title={listening ? 'Dinleniyor — durdurmak için tıkla' : label}
        className={[
          'inline-flex size-11 items-center justify-center rounded-full transition duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-40',
          listening
            ? 'bg-tomato text-paper shadow-btn-primary motion-safe:animate-pulse'
            : 'bg-cream text-ink hover:bg-line/50',
          className,
        ].join(' ')}
      >
        <Mic className="size-4" aria-hidden />
      </button>
      {error ? (
        <p
          id={liveId}
          role="alert"
          className="absolute left-1/2 top-full z-10 mt-1 w-max max-w-[220px] -translate-x-1/2 rounded-xl bg-berry px-2 py-1 text-center text-xs font-bold text-paper"
        >
          {error}
        </p>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {listening ? 'Dinleniyor' : ''}
      </span>
    </div>
  )
}
