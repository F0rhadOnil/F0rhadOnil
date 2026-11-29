/* Clerkit service worker. Bump CACHE with every release (e.g. clerkit-v1.1):
   a changed sw.js makes the browser install a new worker and the app shows "Update". */
var CACHE = 'clerkit-v4.0';

// Files fetched and cached when the worker installs.
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/favicon-32.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/splash-bg.jpg'];

// Install: pre-cache the core files (a failed file is skipped, not fatal).
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (r) {
        if (r && r.ok) return c.put(u, r);
      }).catch(function () {});
    }));
  }));
  /* no skipWaiting here: the new version waits until the user taps "Update" */
});

// Message from the page: the user tapped "Update", activate the waiting worker.
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Activate: delete caches of older versions and take control of open pages.
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

// Fetch: same-origin GET requests are answered from the cache first, then the network.
// Offline navigation falls back to the cached app page.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate')
          return caches.match('./').then(function (r) { return r || caches.match('index.html'); });
      });
    })
  );
});
