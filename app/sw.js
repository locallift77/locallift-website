// Lead Inbox app shell: keeps the app page and icons on the device so it opens fast, and with no signal.
// Leads aren't stored here: they load live from the owner's own Google account. With offline mode on, offline.js
// keeps a copy locked with the PIN in this device's storage (never in this cache, never on our side).
var CACHE = 'leadinbox-v4'; // v2: black and gold. v3: offline mode. v4: gold icon, so it looks different from HQ
var SHELL = ['./', 'index.html', 'offline.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/app/') !== 0) return;
  // Network first (so updates show up), the saved copy when offline.
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); if (r.ok) caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); }); }));
});
