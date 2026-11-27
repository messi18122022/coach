// Offline-Cache. Bei jeder Änderung an der App:
//   1. VERSION hier erhöhen
//   2. dieselbe Nummer in index.html bei styles.css / exercises.js / app.js (?v=…) eintragen
const VERSION = 'coach-v10';
const FILES = ['./', 'index.html', 'styles.css?v=10', 'exercises.js?v=10', 'app.js?v=10', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/crest.webp', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/bebas-neue-latin-400-normal.woff2', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-700-normal.woff2'];

self.addEventListener('install', (e) => {
  // cache: 'reload' umgeht den Browser-Cache, damit wirklich die neuen Dateien gespeichert werden
  e.waitUntil(caches.open(VERSION)
    .then((c) => Promise.all(FILES.map((f) => fetch(f, { cache: 'reload' }).then((r) => { if (r.ok) return c.put(f, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Netzwerk zuerst – immer beim Server nachfragen (no-cache), sonst Offline-Kopie.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true })).then((r) => r || caches.match('index.html')))
  );
});
