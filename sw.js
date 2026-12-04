/* Badminton service worker: cache the whole app so it works offline. */
const VERSION = 'badminton-v1';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './rules.js',
  './manifest.webmanifest',
  './we/index.css',
  './we/fonts.css',
  './we/tokens.css',
  './we/components.css',
  './we/toast.js',
  './we/fonts/dm-sans-normal.woff2',
  './we/fonts/dm-sans-italic.woff2',
  './we/fonts/source-serif-4-normal.woff2',
  './we/fonts/source-serif-4-italic.woff2',
  './we/fonts/jetbrains-mono-normal.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const network = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
      return hit || network;
    })
  );
});
