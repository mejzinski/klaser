// Sieć najpierw, a bez internetu ostatnia zapisana wersja.
const WERSJA = 'klaser-1';
const PLIKI = ['./', 'index.html', 'style.css', 'data.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['zilla-slab-latin-500', 'zilla-slab-latin-600', 'zilla-slab-latin-700', 'zilla-slab-latin-ext-500', 'zilla-slab-latin-ext-600', 'zilla-slab-latin-ext-700', 'figtree-latin-400', 'figtree-latin-600', 'figtree-latin-700', 'figtree-latin-ext-400', 'figtree-latin-ext-600', 'figtree-latin-ext-700'].map((f) => `fonts/${f}-normal.woff2`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(WERSJA).then((c) => c.addAll(PLIKI))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('klaser-') && k !== WERSJA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(WERSJA).then((c) => c.put(e.request, k))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
