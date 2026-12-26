// Rundar – jednoduchý service worker: offline záloha a rychlejší opakované načtení
const C = 'startovka-v1'
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png']))) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const r = e.request; const u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/_vercel/')) return
  if (u.pathname.startsWith('/assets/')) { e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); return res }))); return }
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); return res }).catch(() => caches.match(r).then((m) => m || caches.match('/')))) }
})
// Upozornění (jen když si je člověk zapnul v Můj profil)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json() } catch { /* prázdná zpráva */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Rundar', { body: d.body || '', tag: d.tag, icon: '/icon-192.png', badge: '/favicon-96.png', data: { url: d.url || '/' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const u = new URL(e.notification.data && e.notification.data.url || '/', self.location.origin)
  if (u.origin !== self.location.origin) return
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => new URL(x.url).origin === u.origin)
    return c ? c.focus().then((w) => (w || c).navigate(u.href)).catch(() => self.clients.openWindow(u.href)) : self.clients.openWindow(u.href)
  }))
})
