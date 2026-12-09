// Service worker: guarda la app para que funcione sin conexión.
// Cambia CACHE cada vez que publiques una versión nueva.
const CACHE = 'bingo-v3';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'assets/fonts/bricolage-grotesque-latin.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'src/accounting.js',
  'src/app.js',
  'src/drum.js',
  'src/format.js',
  'src/model.js',
  'src/money.js',
  'src/settlement.js',
  'src/speech.js',
  'src/storage.js',
  'src/ui/backup.js',
  'src/ui/balance.js',
  'src/ui/cards.js',
  'src/ui/dom.js',
  'src/ui/drum.js',
  'src/ui/history.js',
  'src/ui/home.js',
  'src/ui/players.js',
  'src/ui/settlement.js',
  'src/ui/setup.js',
  'src/ui/summary.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' pide cada archivo al servidor, sin pasar por la caché HTTP del
  // navegador: si no, una versión nueva podría guardar copias de la anterior.
  const requests = FILES.map((f) => new Request(f, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Primero la red (así una versión nueva se ve en cuanto se abre la app con
// conexión) y, si no hay conexión, la copia guardada.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      const fresh = await fetch(request, { cache: 'no-cache' });
      if (fresh.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(request, fresh.clone());
      }
      return fresh;
    } catch {
      const saved = await caches.match(request, { ignoreSearch: true });
      return saved ?? Response.error();
    }
  })());
});
