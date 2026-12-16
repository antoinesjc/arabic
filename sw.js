/* Service worker: lets the installed app open and work offline.
   App files: network first (so updates arrive as soon as you're online), cache as fallback.
   Fonts and the sync library from other sites: cache first.
   Sync requests to Supabase are never cached. */
var CACHE = 'arabic-v25';
var SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/words.js', 'js/cognates.js', 'js/countries.js', 'js/lessons.js', 'js/numbers.js', 'js/streak.js', 'js/streak2.js', 'js/stories.js', 'js/grammar.js', 'js/focus.js', 'js/categories.js', 'js/misbaha.js',
  'js/city.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (/supabase\.co$/.test(url.hostname)) return; // live sync, never cached

  if (url.origin === self.location.origin) {
    e.respondWith(
      // always ask the server (no-cache revalidates, so an unchanged file costs almost nothing)
      fetch(req, { cache: 'no-cache' }).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error());
        });
      })
    );
    return;
  }

  if (/fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res.ok || res.type === 'opaque') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
          return res;
        });
      })
    );
  }
});
