/* Blackout service worker: keeps the app on the phone so it opens fast and works offline.
   Bump CACHE when the files in vendor/ change. The log syncs through Firebase, not this cache. */
const CACHE = 'blackout-v1'
// No 'index.html' here: Cloudflare redirects it to '/', and iPhone Safari won't open a page a service worker
// serves with a redirect on it ("Response served by service worker has redirections").
const SHELL = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'favicon-32.png',
  'fonts/bricolage.woff2', 'fonts/b612-mono-700.woff2',
  'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js']

// A copy of a response without its redirect mark
async function clean(res) {
  if (!res.redirected) return res
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers })
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith('blackout-') && k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // sign in and sync go straight to the network

  // The page itself: newest when online, the saved copy when not. Saved and served without any redirect.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // In an outage the signal is often weak: after 4 seconds, open the saved copy instead of waiting
        const net = fetch(req)
        net.catch(() => {})
        const saved = await caches.match('./')
        const res = await (saved ? Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]) : net)
        if (res.ok) { const c = await caches.open(CACHE); c.put('./', (await clean(res.clone()))) }
        return res.redirected ? clean(res) : res
      } catch {
        const hit = await caches.match('./')
        return hit ? clean(hit) : Response.error()
      }
    })())
    return
  }

  // Everything else: the saved copy, refreshed quietly
  event.respondWith((async () => {
    const c = await caches.open(CACHE)
    const hit = await c.match(req)
    const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res }).catch(() => null)
    return hit || (await net) || Response.error()
  })())
})
