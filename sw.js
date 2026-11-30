const CACHE_NAME = 'fujairah-scada-2026-final-v1';

const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/main.js',
  './js/core/dom.js',
  './js/core/storage.js',
  './js/core/export.js',
  './js/data/phases.js',
  './js/data/learn.js',
  './js/data/curriculum.js',
  './js/data/capstone.js',
  './js/data/troubleshoot.js',
  './js/data/reference.js',
  './js/modules/tooltips.js',
  './js/modules/phases.js',
  './js/modules/commissioning.js',
  './js/modules/architecture.js',
  './js/modules/simulators.js',
  './js/modules/learn.js',
  './js/modules/capstone.js',
  './js/modules/reference.js',
  './js/modules/troubleshoot.js',
  './js/modules/calculators.js',
  './js/modules/search.js',
  './js/sim/helpers.js',
  './js/sim/ops.js',
  './js/sim/control.js',
  './js/sim/field.js',
  './js/sim/advanced.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put('./index.html', clone));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./offline.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
