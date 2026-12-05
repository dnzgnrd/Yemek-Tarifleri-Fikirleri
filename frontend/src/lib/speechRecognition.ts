/** Web Speech API (Chrome / Edge). Firefox/Safari genelde yok. */

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onstart: ((ev: Event) => void) | null
  onend: ((ev: Event) => void) | null
  onerror: ((ev: Event & { error?: string }) => void) | null
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null
}

export interface SpeechRecognitionResultEventLike {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null
}

export function speechErrorMessage(code: string | undefined): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.'
    case 'no-speech':
      return 'Ses algılanamadı. Tekrar dene.'
    case 'audio-capture':
      return 'Mikrofon bulunamadı.'
    case 'network':
      return 'Ses tanıma için ağ gerekli. Bağlantını kontrol et.'
    case 'aborted':
      return ''
    default:
      return 'Ses tanıma çalışmadı. Tekrar dene.'
  }
}
