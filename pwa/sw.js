// Offline play for the website. Every file of this build is saved on the device the first time the page opens, so the installed app
// (Add to Home Screen) starts with no internet at all. FILES and VERSION are filled in by pwa/plugin.js at build time.
const VERSION = '__VERSION__', FILES = __FILES__;
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  if (q.mode === 'navigate') {
    // the page itself: the newest one when online (it may name a newer build), the saved one when the network is gone or too slow
    const saved = () => caches.match('./', { cacheName: VERSION }).then((r) => r || caches.match('./index.html'));
    e.respondWith(new Promise((done) => {
      let over = false; const t = setTimeout(() => saved().then((r) => { if (r && !over) { over = true; done(r); } }), 3000);
      fetch(q).then((r) => { if (!over) { over = true; clearTimeout(t); done(r); } }, () => saved().then((r) => { if (!over) { over = true; clearTimeout(t); done(r || Response.error()); } }));
    }));
    return;
  }
  // everything else has its content in its name, so a saved copy is always right
  e.respondWith(caches.match(q, { ignoreSearch: true }).then((r) => r || fetch(q)));
});
