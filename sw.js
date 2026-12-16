// sw.js — Bab-Tick
// Simpan fail app dan skrip Firebase supaya Bab-Tick boleh dipasang dan dibuka tanpa internet.
// Bila mana-mana fail app diubah, naikkan nombor VERSI supaya telefon ambil fail baharu.
// Semua app sayaz06.github.io berkongsi storan cache yang sama, jadi skrip ini hanya sentuh cache 'babtick-' sendiri.
var VERSI = 1;
var AWALAN = 'babtick-';
var CACHE = AWALAN + 'v' + VERSI;
var SKOP = new URL('./', self.location).pathname;
var FAIL_WAJIB = ['./', 'index.html'];
var FAIL_LAIN = ['manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
var FIREBASE = 'https://www.gstatic.com/firebasejs/10.14.1/';
var FAIL_FIREBASE = [
  FIREBASE + 'firebase-app-compat.js',
  FIREBASE + 'firebase-auth-compat.js',
  FIREBASE + 'firebase-firestore-compat.js'
];

// Skrip Firebase dari laman lain: cuba cara biasa dahulu, kemudian cara tanpa CORS
function ambilLuar(url) {
  return fetch(url, { mode: 'cors', credentials: 'omit' }).then(function (res) {
    if (res && res.ok) return res;
    throw new Error('gagal');
  })['catch'](function () {
    return fetch(url, { mode: 'no-cors', credentials: 'omit' });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FAIL_WAJIB).then(function () {
      // Logo dan skrip Firebase tidak menghalang app dipasang; dicuba lagi semasa app dibuka
      var lain = FAIL_LAIN.map(function (f) { return c.add(f)['catch'](function () {}); });
      var fb = FAIL_FIREBASE.map(function (u) {
        return ambilLuar(u).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) return c.put(u, res);
        })['catch'](function () {});
      });
      return Promise.all(lain.concat(fb));
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nama) {
    return Promise.all(nama.filter(function (n) {
      return n.indexOf(AWALAN) === 0 && n !== CACHE;
    }).map(function (n) { return caches['delete'](n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var href = url.href.split('?')[0];

  // Skrip Firebase: guna simpanan dahulu (fail versi tetap, tidak berubah)
  if (href.indexOf(FIREBASE) === 0) {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(href).then(function (r) {
        return r || fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) c.put(href, res.clone());
          return res;
        });
      });
    }));
    return;
  }

  // Selain fail app sendiri (contohnya pangkalan data Firebase): biar terus ke internet
  if (url.origin !== self.location.origin || url.pathname.indexOf(SKOP) !== 0) return;

  if (req.mode === 'navigate') {
    // Laman: ambil dari internet dahulu supaya kemas kini terus nampak, guna simpanan bila tiada internet
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) {
        var salinan = res.clone();
        caches.open(CACHE).then(function (c) { c.put('index.html', salinan); });
      }
      return res;
    })['catch'](function () {
      return caches.open(CACHE).then(function (c) {
        return c.match('index.html').then(function (r) { return r || c.match('./'); });
      });
    }));
    return;
  }

  // Fail lain (logo, manifest): guna simpanan dahulu
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req).then(function (r) {
      return r || fetch(req).then(function (res) {
        if (res && res.ok && res.status === 200) c.put(req, res.clone());
        return res;
      });
    });
  }));
});
