const CACHE_NAME = 'pdf-studio-v73';
const APP_FILES = ['./', './index.html', './manifest.json', './icon.svg', './sd-auth.js?v=8', '../i18n.js?v=1', '../sd-auth.js?v=8'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pdf-studio-') && key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('Authorization')) return;
  const url = new URL(event.request.url);
  const isCdn = ['cdnjs.cloudflare.com', 'unpkg.com', 'cdn.jsdelivr.net', 'www.gstatic.com'].includes(url.hostname);
  const isLocal = url.origin === self.location.origin;

  if (isLocal || isCdn) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          if (response && response.status === 200 && !/no-store|private/i.test(response.headers.get('Cache-Control') || '') && (response.type === 'basic' || response.type === 'cors')) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => cached);
      })
    );
  }
});
