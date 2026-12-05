import { useEffect, useState } from 'react'
import { applyPwaUpdate, PWA_UPDATE_EVENT } from '@/lib/registerPwa'

/**
 * Yeni PWA sürümü hazır olunca mevcut FlashToast dilinde bildirim.
 * Kalıcı nav butonu yok; yalnızca güncelleme anında.
 */
export function PwaUpdateToast() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onUpdate = () => setVisible(true)
    window.addEventListener(PWA_UPDATE_EVENT, onUpdate)
    return () => window.removeEventListener(PWA_UPDATE_EVENT, onUpdate)
  }, [])

  if (!visible) return null

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-center gap-3 rounded-md border border-cream-dark bg-ink px-4 py-3 text-center text-sm text-cream shadow-lg sm:left-auto sm:right-6"
    >
      <span>Yeni sürüm hazır.</span>
      <button
        type="button"
        onClick={() => applyPwaUpdate()}
        className="shrink-0 rounded-full bg-tomato px-3 py-1.5 text-sm font-extrabold text-paper focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
      >
        Yenile
      </button>
    </div>
  )
}
