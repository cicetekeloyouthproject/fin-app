/* CYP FIN: keeps the app on the phone, so it opens at once and without internet. Change VERSION at every update: the phones take the new files only then. */
var VERSION = 'cyp-fin-beta-1.59.1';
var FILES = ['./', 'index.html', 'core.js', 'budget.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-48.png', 'ds/tokens.css', 'ds/bundle.css', 'ds/icons.js', 'ds/cyp-fin.svg', 'ds/cyp-seal.png', 'ds/fonts/Ubuntu-Medium.woff2', 'ds/fonts/Ubuntu-Bold.woff2', 'ds/fonts/OpenSans-Regular.woff2', 'ds/fonts/OpenSans-Bold.woff2'];
/* the start of the SHA-256 of each file, written by build/sw_hash.py: a version is kept only if all its files are of the same version */
var HASH = {"./": "736ab39c5c63b184", "index.html": "736ab39c5c63b184", "core.js": "c79fcd67abd016e6", "budget.js": "ee30a3e795bf1737", "manifest.webmanifest": "617913c05767d4ae", "icons/icon-192.png": "edbfedea3f6435c7", "icons/icon-512.png": "801c79777e9df947", "icons/icon-maskable-512.png": "a6e8b9bd5aabdbe0", "icons/apple-touch-icon.png": "dfc47711658859c0", "icons/favicon-48.png": "5d668cbc418a1ab7", "ds/tokens.css": "accf64c326d9e169", "ds/bundle.css": "21b3b7295feb9dd7", "ds/icons.js": "43abf8c6ffdaac65", "ds/cyp-fin.svg": "52c4c6d741cb2e3d", "ds/cyp-seal.png": "94033d709b1366e2", "ds/fonts/Ubuntu-Medium.woff2": "e8e147e15907f25c", "ds/fonts/Ubuntu-Bold.woff2": "7c00752ce82d6aba", "ds/fonts/OpenSans-Regular.woff2": "e7af9d60d875eb1c", "ds/fonts/OpenSans-Bold.woff2": "114f872abf6cae70"};
function same(f, res) {
  if (!HASH[f] || !self.crypto || !crypto.subtle) return Promise.resolve(res);
  return res.clone().arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (d) {
    var h = Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    if (h.slice(0, 16) !== HASH[f]) throw new Error('old file: ' + f); return res;
  });
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(FILES.map(function (f) { return fetch(new Request(f, { cache: 'no-cache' })).then(function (res) { if (!res.ok) throw new Error(f); return same(f, res); }).then(function (res) { return c.put(f, res); }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return /^cyp-fin-/.test(k) && k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
var OWN = FILES.map(function (f) { return new URL(f, self.location.href).pathname; });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; /* the database is never kept here */
  if (url.searchParams.has('x')) return; /* ?x= reads the file online: used to check a publication */
  /* the copy first: a network without internet would keep the app waiting */
  var own = OWN.indexOf(url.pathname) >= 0 || /\/pdfjs\//.test(url.pathname);
  e.respondWith(caches.open(VERSION).then(function (c) {
    return (own ? c.match(url.origin + url.pathname) : Promise.resolve()).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (own && res && res.ok) c.put(url.origin + url.pathname, res.clone()); return res; }).catch(function (x) { if (req.mode !== 'navigate') throw x; return c.match('index.html').then(function (h) { return h || Promise.reject(x); }); });
    });
  }));
});
