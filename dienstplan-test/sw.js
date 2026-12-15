const CACHE='sdhub-dp-personal-pilot-16';
const paths=['./','./index.html','./app.js','./app.css','./appearance.css','./appearance.js','./adhan-4.4.6.js','./prayer-times.js','./prayer-times.css','./calendar-systems.js','./calendar-systems.css','./date-converter.js','./install.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(paths.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sdhub-dp-personal-pilot-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!paths.includes(e.request.url))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>caches.open(CACHE).then(c=>c.match(e.request.url)).then(r=>r||Response.error())));
});
