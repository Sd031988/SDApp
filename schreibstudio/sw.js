const CACHE_NAME = 'sd-schreibstudio-v32';
const APP_FILES = ['./', './index.html', './manifest.json', './icon.svg', './sd-auth.js?v=8', '../i18n.js?v=1', '../sd-auth.js?v=8'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('sd-schreibstudio-') && key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

// Grosse KI-Modelldateien (SD Lotse) nicht doppelt speichern - die
// Bibliothek legt sie schon selbst im Browser-Speicher ab.
const NICHT_CACHEN = /(^|\.)(huggingface\.co|hf\.co|xethub\.hf\.co|raw\.githubusercontent\.com)$/;

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('Authorization')) return;
  try {
    if (NICHT_CACHEN.test(new URL(event.request.url).hostname)) return;
  } catch (e) { /* ungueltige URL: normal weiter */ }
  event.respondWith(
    fetch(event.request).then(response => {
      if (response && response.ok && !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request))
  );
});
