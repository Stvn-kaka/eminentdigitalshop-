// Small service worker: makes the site installable and keeps the app working on weak connections.
// It never caches payments, API calls, Supabase data or book/course files.
// Updates reach people fast: pages, the app manifest (name + icon) and images are always checked online first;
// only the hashed /assets files (which never change once built) are served straight from the cache.
const CACHE = 'eds-v7'
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
const save = (req, res) => { const html = (res.headers.get('content-type') || '').includes('text/html'); if (res.ok && (req.mode === 'navigate' || !html)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? '/' : req, copy)) } return res }
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  // Pages: fresh when online, saved copy when offline.
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then((res) => save(r, res)).catch(() => caches.match('/'))); return }
  // Built files have a unique name per version: cache forever.
  if (u.pathname.startsWith('/assets/')) { e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => save(r, res)))); return }
  // Manifest, icons, covers, logos: network first so changes show up at once; cache only as an offline fallback.
  if (/\.(png|jpg|jpeg|webp|svg|webmanifest)$/.test(u.pathname)) { e.respondWith(fetch(r).then((res) => save(r, res)).catch(() => caches.match(r))) }
})
