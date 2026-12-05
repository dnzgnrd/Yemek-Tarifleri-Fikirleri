/** Production'da service worker kaydı. Dev (HMR) bozulmasın diye yalnızca PROD. */

export const PWA_UPDATE_EVENT = 'tarifler:pwa-update'

let registrationRef: ServiceWorkerRegistration | null = null
let updateNotified = false

function notifyUpdateReady(): void {
  if (updateNotified) return
  updateNotified = true
  window.dispatchEvent(new Event(PWA_UPDATE_EVENT))
}

function watchWorker(worker: ServiceWorker): void {
  worker.addEventListener('statechange', () => {
    if (
      worker.state === 'installed' &&
      navigator.serviceWorker.controller
    ) {
      notifyUpdateReady()
    }
  })
}

/**
 * Çıkış / hesap silme: SW'ye kullanıcı önbelleğini temizle mesajı.
 * Dev'de SW yoksa no-op.
 */
export function clearAuthCaches(): void {
  if (!('serviceWorker' in navigator)) return
  const controller = navigator.serviceWorker.controller
  if (controller) {
    controller.postMessage({ type: 'CLEAR_AUTH_CACHE' })
    return
  }
  void caches.keys().then((keys) =>
    Promise.all(
      keys
        .filter((k) => k.startsWith('tarifler-'))
        .map((k) => caches.delete(k)),
    ),
  )
}

/** Yeni SW'yi etkinleştirip sayfayı yeniler. */
export function applyPwaUpdate(): void {
  const waiting = registrationRef?.waiting
  if (waiting) {
    waiting.postMessage('SKIP_WAITING')
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        window.location.reload()
      },
      { once: true },
    )
    return
  }
  window.location.reload()
}

export function registerPwa(): void {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/service-worker.js', { scope: '/' })
      .then((registration) => {
        registrationRef = registration

        if (registration.waiting && navigator.serviceWorker.controller) {
          notifyUpdateReady()
        }

        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          if (worker) watchWorker(worker)
        })

        // Periyodik kontrol (sekme uzun açık kaldıysa)
        window.setInterval(() => {
          void registration.update()
        }, 60 * 60 * 1000)
      })
      .catch((err) => {
        console.warn('[pwa] Service worker kaydı başarısız:', err)
      })
  })
}
