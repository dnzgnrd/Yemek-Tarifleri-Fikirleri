import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(display-mode: standalone)').matches) return true
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return Boolean(nav.standalone)
}

/** beforeinstallprompt ile "Uygulamayı yükle" — yüklüyse gizlenir. */
export function InstallPwaButton({
  className,
  menuItem = false,
}: {
  className?: string
  /** Mobil menü satırı: tam genişlik, "Yükle" metni */
  menuItem?: boolean
} = {}) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  )
  const [installed, setInstalled] = useState(isStandaloneDisplay)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isStandaloneDisplay()) {
      setInstalled(true)
      return
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferred(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed || !deferred) return null

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        void (async () => {
          setBusy(true)
          try {
            await deferred.prompt()
            const choice = await deferred.userChoice
            if (choice.outcome === 'accepted') {
              setInstalled(true)
              setDeferred(null)
            }
          } finally {
            setBusy(false)
          }
        })()
      }}
      className={
        className ??
        (menuItem
          ? 'inline-flex min-h-11 w-full items-center gap-2 rounded-full px-3 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60'
          : 'inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-sm font-extrabold text-ink shadow-candy hover:bg-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60 sm:px-4')
      }
      aria-label="Uygulamayı cihazına yükle"
    >
      <Download className="size-4 shrink-0" aria-hidden />
      {menuItem ? (
        <span>{busy ? 'Yükleniyor…' : 'Yükle'}</span>
      ) : (
        <>
          <span className="hidden sm:inline">
            {busy ? 'Yükleniyor…' : 'Uygulamayı yükle'}
          </span>
          <span className="sm:hidden">{busy ? '…' : 'Yükle'}</span>
        </>
      )}
    </button>
  )
}
