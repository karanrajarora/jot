// Jot service worker: caches the app shell so it opens instantly and works offline.
// Notes are NOT handled here; they live in IndexedDB on the device.
const CACHE = 'jot-v10';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192-blue-v9.png', './icon-512-blue-v9.png', './apple-touch-icon-blue-v9.png', './apple-touch-icon-yellow-v9.png', './apple-touch-icon-orange-v9.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // The page itself: network first (so updates arrive on the next launch), cached copy if offline/slow.
  if (req.mode === 'navigate') {
    e.respondWith(
      Promise.race([fetch(req.url, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(rej, 3000))])
        .then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); } return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else: cached copy now, refreshed in the background.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
