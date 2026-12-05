import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  speechErrorMessage,
  type SpeechRecognitionLike,
} from '@/lib/speechRecognition'

interface UseSpeechRecognitionOptions {
  lang?: string
  /** final transcript parçası */
  onFinal?: (transcript: string) => void
  /** interim + şimdiye kadarki final birleşimi */
  onInterim?: (transcript: string) => void
}

export function useSpeechRecognition({
  lang = 'tr-TR',
  onFinal,
  onInterim,
}: UseSpeechRecognitionOptions = {}) {
  const supported = isSpeechRecognitionSupported()
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const finalsRef = useRef('')
  const onFinalRef = useRef(onFinal)
  const onInterimRef = useRef(onInterim)

  useEffect(() => {
    onFinalRef.current = onFinal
    onInterimRef.current = onInterim
  }, [onFinal, onInterim])

  const stop = useCallback(() => {
    const rec = recognitionRef.current
    if (!rec) return
    try {
      rec.stop()
    } catch {
      // ignore
    }
  }, [])

  const abort = useCallback(() => {
    const rec = recognitionRef.current
    if (!rec) return
    try {
      rec.abort()
    } catch {
      // ignore
    }
    recognitionRef.current = null
    setListening(false)
  }, [])

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setError('Bu tarayıcıda sesli yazma yok. Chrome veya Edge dene.')
      return
    }

    abort()
    setError(null)
    finalsRef.current = ''

    const rec = new Ctor()
    rec.lang = lang
    rec.continuous = false
    rec.interimResults = true
    rec.maxAlternatives = 1
    recognitionRef.current = rec

    rec.onstart = () => setListening(true)
    rec.onend = () => {
      setListening(false)
      recognitionRef.current = null
    }
    rec.onerror = (ev) => {
      const msg = speechErrorMessage(ev.error)
      if (msg) setError(msg)
      setListening(false)
    }
    rec.onresult = (ev) => {
      let interim = ''
      let chunkFinal = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const result = ev.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) chunkFinal += text
        else interim += text
      }
      if (chunkFinal) {
        const next = `${finalsRef.current}${chunkFinal}`.replace(/\s+/g, ' ')
        finalsRef.current = next.trimStart()
        onFinalRef.current?.(chunkFinal.trim())
      }
      const combined = `${finalsRef.current}${interim ? ` ${interim}` : ''}`.replace(
        /\s+/g,
        ' ',
      ).trim()
      onInterimRef.current?.(combined)
    }

    try {
      rec.start()
    } catch {
      setError('Ses tanıma başlatılamadı.')
      setListening(false)
      recognitionRef.current = null
    }
  }, [abort, lang])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  useEffect(() => () => abort(), [abort])

  return {
    supported,
    listening,
    error,
    clearError: () => setError(null),
    start,
    stop,
    toggle,
  }
}
