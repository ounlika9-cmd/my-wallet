const CACHE_NAME = 'my-wallet-pwa-v24';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest?v=20',
  './css/styles.css?v=23',
  './js/i18n.js?v=24',
  './js/engine.js?v=14',
  './js/auth.js?v=24',
  './js/charts.js?v=14',
  './js/pdf.js?v=20',
  './js/app.js?v=24',
  './icons/khmer-crest.png?v=20',
  './icons/khmer-crest-512.png?v=20',
  './icons/khmer-apsara.png?v=17',
  './icons/corner-tl.png?v=13',
  './icons/corner-tr.png?v=13',
  './icons/corner-bl.png?v=13',
  './icons/corner-br.png?v=13'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.pathname.startsWith('/api/') || reqUrl.pathname === '/admin' || reqUrl.pathname === '/admin.html') return;

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
