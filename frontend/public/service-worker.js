/* Tarifler PWA — vanilla service worker (ek kütüphane yok) */
/* global self, caches, fetch, clients */

const CACHE_VERSION = 'tarifler-v4'
const SHELL_CACHE = `${CACHE_VERSION}-shell`
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`
/** Runtime (JS/CSS/font) üst sınırı — en eski girdiler silinir */
const RUNTIME_MAX_ENTRIES = 60

/** Kurulumda önbelleğe alınan sabit dosyalar (Vite public/) */
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE)
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(url)
          } catch (err) {
            console.warn('[tarifler-sw] precache atlandı:', url, err)
          }
        }),
      )
      // skipWaiting yok — kullanıcı "Yenile" deyince SKIP_WAITING mesajı gelir
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith('tarifler-') && !key.startsWith(CACHE_VERSION),
          )
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

async function trimRuntimeCache(cache) {
  const keys = await cache.keys()
  if (keys.length <= RUNTIME_MAX_ENTRIES) return
  const excess = keys.length - RUNTIME_MAX_ENTRIES
  await Promise.all(
    keys.slice(0, excess).map((req) => cache.delete(req)),
  )
}

async function cachePut(request, cacheName, response) {
  if (!response || !response.ok || response.type === 'opaque') return
  const cache = await caches.open(cacheName)
  if (cacheName === RUNTIME_CACHE) {
    // Yeniden yazınca sırayı taze tut (yaklaşık LRU)
    await cache.delete(request)
  }
  await cache.put(request, response.clone())
  if (cacheName === RUNTIME_CACHE) {
    await trimRuntimeCache(cache)
  }
}

/** /api (auth dahil) ve /uploads: asla Cache Storage'a yazılmaz — network-only */
function isNetworkOnlyPath(url) {
  return (
    url.pathname.startsWith('/api') || url.pathname.startsWith('/uploads')
  )
}

async function handleFetch(event) {
  const { request } = event
  if (request.method !== 'GET') {
    return fetch(request)
  }

  const url = new URL(request.url)

  if (isNetworkOnlyPath(url)) {
    return fetch(request)
  }

  // Üçüncü taraf (Google Fonts vb.) artık yok — dış origin cache’lenmez
  if (url.origin !== self.location.origin) {
    return fetch(request)
  }

  // Kendi sunucumuzdaki woff2 fontları runtime cache (çevrimdışı)
  if (url.pathname.endsWith('.woff2') || url.pathname.includes('/fonts/')) {
    const cachedFont = await caches.match(request)
    if (cachedFont) {
      event.waitUntil(
        (async () => {
          try {
            const fresh = await fetch(request)
            await cachePut(request, RUNTIME_CACHE, fresh)
          } catch {
            /* offline */
          }
        })(),
      )
      return cachedFont
    }
    try {
      const networkResponse = await fetch(request)
      await cachePut(request, RUNTIME_CACHE, networkResponse)
      return networkResponse
    } catch {
      return new Response('', { status: 503 })
    }
  }

  const acceptsHtml = request.headers.get('accept')?.includes('text/html')
  if (request.mode === 'navigate' || acceptsHtml) {
    try {
      const networkResponse = await fetch(request)
      if (networkResponse.ok) {
        await cachePut(request, SHELL_CACHE, networkResponse)
      }
      return networkResponse
    } catch {
      const cached =
        (await caches.match(request)) ||
        (await caches.match('/index.html')) ||
        (await caches.match('/'))
      if (cached) return cached
      return new Response('Çevrimdışı. Bağlantı gelince tekrar dene.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }
  }

  const cached = await caches.match(request)
  if (cached) {
    event.waitUntil(
      (async () => {
        try {
          const fresh = await fetch(request)
          await cachePut(request, RUNTIME_CACHE, fresh)
        } catch {
          // çevrimdışı
        }
      })(),
    )
    return cached
  }

  try {
    const networkResponse = await fetch(request)
    await cachePut(request, RUNTIME_CACHE, networkResponse)
    return networkResponse
  } catch {
    return new Response('Kaynak çevrimdışı kullanılamıyor.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
}

self.addEventListener('fetch', (event) => {
  event.respondWith(handleFetch(event))
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting()
    return
  }
  if (event.data && event.data.type === 'CLEAR_AUTH_CACHE') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys()
        await Promise.all(
          keys
            .filter((key) => key.startsWith('tarifler-'))
            .map((key) => caches.delete(key)),
        )
      })(),
    )
  }
})
