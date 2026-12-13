/* Polyglot6 Service Worker — Fase 3 (Cache v3 con attivazione immediata) */
const CACHE_NAME = 'polyglot6-shell-v3';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './srs.js',
  './api.js',
  './sync.js',
  './input.js',
  './speech.js',
  './stats.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Permette all'app di forzare l'attivazione immediata di una nuova versione SW
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Non intercettare mai le chiamate esterne API (Gemini / GitHub)
  if (
    url.hostname.includes('generativelanguage.googleapis.com') ||
    url.hostname.includes('api.github.com')
  ) {
    return;
  }

  // Same-origin App Shell: stale-while-revalidate per disponibilità offline + aggiornamenti rapidi
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
    return;
  }

  // CDN asset leggeri (Google Fonts + WanaKana unpkg): cache-first con fallback silenzioso offline
  if (
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname === 'unpkg.com'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => new Response('', { status: 204 }));
      })
    );
  }
});
