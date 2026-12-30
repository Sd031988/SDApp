const CACHE_NAME = 'sd-bewerbungsstudio-v248';
const APP_FILES = [
  './Lebenslauf_app.html',
  './manifest.json',
  './icon.svg',
  './sd-auth.js?v=5',
  './i18n.js?v=1',
  './mein-sd-hub/index.html',
  './mein-sd-hub/data.js',
  './mein-sd-hub/app.js',
  './mein-sd-hub/agenten-pruefung.js',
  './mein-sd-hub/agenten-speicher.js',
  './mein-sd-hub/akademie-lernen.js',
  './mein-sd-hub/kurse/ki-agenten.js',
  './mein-sd-hub/kurse/python-start.js',
  './mein-sd-hub/kurse/python-aufbau.js',
  './design/theme.js',
  './design/theme.css',
  './mein-sd-hub/akademie-i18n.js',
  './mein-sd-hub/hub-uebersetzen.js',
  './i18n.js',
  './mein-sd-hub/akademie-uebungen.js',
  './mein-sd-hub/styles.css',
  './mein-sd-hub/kurse/german.js',
  './mein-sd-hub/kurse/deutsch-a2.js',
  './mein-sd-hub/kurse/deutsch-b1.js',
  './mein-sd-hub/kurse/deutsch-beruf.js',
  './mein-sd-hub/kurse/digital.js',
  './mein-sd-hub/kurse/internet-email.js',
  './mein-sd-hub/kurse/sicher-im-netz.js',
  './mein-sd-hub/kurse/buero-programme.js',
  './mein-sd-hub/kurse/digitale-profiwerkzeuge.js',
  './mein-sd-hub/kurse/code.js',
  './mein-sd-hub/kurse/webdesign.js',
  './mein-sd-hub/kurse/javascript.js',
  './mein-sd-hub/kurse/javascript-aufbau.js',
  './mein-sd-hub/kurse/saubere-webapps.js',
  './mein-sd-hub/daten/fragen.json',
  './mein-sd-hub/p4-quiz.html',
  './mein-sd-hub/p4-module/index.html',
  './mein-sd-hub/p4-module/app.mjs',
  './mein-sd-hub/p4-module/rechner.mjs'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith('sd-bewerbungsstudio-') && key !== CACHE_NAME).map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

// Grosse KI-Modelldateien (lokales Llama im KI-Assistenten) NICHT hier
// zwischenspeichern: die Bibliothek legt sie schon selbst im Browser-
// Speicher ab - sonst laegen ca. 1-2 GB doppelt auf dem Geraet.
const NICHT_CACHEN = /(^|\.)(huggingface\.co|hf\.co|xethub\.hf\.co|raw\.githubusercontent\.com)$/;

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  try {
    const url = new URL(event.request.url);
    // Feedback responses can contain private data and must never be cached.
    if (/(^|\/)feedback(?:-server|-api)?(\/|$)/.test(url.pathname) || event.request.headers.has('Authorization')) return;
    if (NICHT_CACHEN.test(url.hostname)) return;
  } catch (e) { /* ungueltige URL: normal weiter */ }
  // Netzwerk zuerst, damit Änderungen sofort ankommen; nur erfolgreiche
  // Antworten werden zwischengespeichert (nie eine Fehlerseite/404), und nur
  // wenn das Netz nicht erreichbar ist, wird auf den Cache zurückgegriffen.
  event.respondWith(
    fetch(event.request).then(response => {
      if (response && response.ok && !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request).then(r => r || caches.match(event.request, { ignoreSearch: true })))
  );
});
