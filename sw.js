// Service worker: guarda la app para que funcione sin conexión.
// Cambia CACHE cada vez que publiques una versión nueva.
const CACHE = 'bingo-v1';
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
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)),
  );
});
