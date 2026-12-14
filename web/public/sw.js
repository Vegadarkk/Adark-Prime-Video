// Service worker minimal : l'application s'ouvre instantanément et reste installable.
// Les vidéos et l'API (/jf) ne sont jamais mises en cache.
const CACHE = 'adark-shell-v1'
const SHELL = ['/', '/manifest.webmanifest', '/brand/logo-clair.webp', '/favicon.png', '/icons/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/jf') || url.pathname.endsWith('.mp4')) return
  if (e.request.mode === 'navigate') {
    // Réseau d'abord, coquille en cache si hors ligne.
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/', copy)); return r }).catch(() => caches.match('/')))
    return
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/brand/') || url.pathname.startsWith('/icons/')) {
    // Fichiers versionnés : cache d'abord.
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) } return r })))
  }
})
