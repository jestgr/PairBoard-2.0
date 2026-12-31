// ============================================================
// PairBoard Service Worker
// Strategy:
//   • App shell (HTML, manifest, icons) — cached on install
//   • Screenshot reading (vendor/tesseract, 15 MB) — a cache of its own that
//     app updates leave alone; what an older version stored is moved over
//   • CDN resources (PDF.js, Tesseract, etc.) — cached on first
//     fetch, served from cache forever after (one-time download)
//   • POST/non-GET requests — never intercepted
//   • Future large models (LLM) — handled separately via
//     IndexedDB in the app; NOT cached here (too large for Cache API)
//
// To release an update: bump CACHE_VERSION below, redeploy.
// Browser detects the changed sw.js, installs new shell cache,
// deletes the old one, and notifies the user to refresh.
// ============================================================

const CACHE_VERSION  = 'v2.0.37';
const SHELL_CACHE    = 'pb-shell-'   + CACHE_VERSION;
const RUNTIME_CACHE  = 'pb-runtime-' + CACHE_VERSION;

// The screenshot reader's files. This name changes ONLY when those files change (also in index.html, PB.offlineAssets):
// a new name makes every phone download 15 MB again.
const OCR_CACHE = 'pb-ocr-v1';
const OCR_FILES = [
  './vendor/tesseract/tesseract.min.js',
  './vendor/tesseract/worker.min.js',
  './vendor/tesseract/tesseract-core.wasm.js',
  './vendor/tesseract/eng.traineddata.gz'
].map(function(f) { return new URL(f, self.location.href).href; });

// Files cached immediately on install (core app shell).
// Kept lightweight so install succeeds in milliseconds without network timeouts.
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

// ── Install ─────────────────────────────────────────────────
self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function(cache) { return cache.addAll(SHELL_FILES); })
      .then(function() { return self.skipWaiting(); }) // activate immediately
  );
});

// ── Activate ────────────────────────────────────────────────
// Delete the caches of previous versions, but first move the screenshot reader's files out of them, one at a time (a phone
// short of space never holds a second full set). A file that can't be moved stays where it is until the next update; the
// rest of that old cache goes, so an old page can never be served from it.
function moveOcrFile(url, oldNames) {
  return Promise.all([OCR_CACHE].concat(oldNames).map(function(name) {
    return caches.open(name).then(function(c) {
      return c.match(url).then(function(res) { return { cache: c, res: res && res.ok ? res : null }; });
    });
  })).then(function(found) {
    var kept = found[0], older = found.slice(1), source = older.filter(function(o) { return o.res; })[0];
    if (!source && !kept.res) return;
    return (kept.res ? Promise.resolve() : kept.cache.put(url, source.res)).then(
      function() { return older; },
      function() { return older.filter(function(o) { return o !== source; }); }     // not moved: one old copy stays
    ).then(function(drop) { return Promise.all(drop.map(function(o) { return o.cache.delete(url); })); });
  });
}
function dropOld(name) {
  return caches.open(name).then(function(c) {
    return c.keys().then(function(reqs) {
      var stay = reqs.filter(function(r) { return OCR_FILES.indexOf(r.url) >= 0; });
      if (!stay.length) return caches.delete(name);
      return Promise.all(reqs.map(function(r) { return stay.indexOf(r) >= 0 ? null : c.delete(r); }));
    });
  });
}
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys()
      .then(function(keys) {
        var old = keys.filter(function(k) { return k !== SHELL_CACHE && k !== RUNTIME_CACHE && k !== OCR_CACHE; });
        return OCR_FILES.reduce(function(before, url) {
          return before.then(function() { return moveOcrFile(url, old); });
        }, Promise.resolve()).then(function() {
          return Promise.all(old.map(dropOld));
        });
      })
      .then(function() { return self.clients.claim(); }) // take control immediately
  );
});

// ── Fetch ───────────────────────────────────────────────────
self.addEventListener('fetch', function(e) {
  var req = e.request;

  // Only handle GET
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  var isSameOrigin = url.origin === self.location.origin;

  // Navigation (page load) — always serve index.html from shell cache
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html').then(function(cached) {
        return cached || fetch(req);
      })
    );
    return;
  }

  if (isSameOrigin) {
    // ── Shell files: cache-first ──────────────────────────
    e.respondWith(
      caches.match(req).then(function(cached) {
        if (cached) return cached;
        // Not in shell cache yet (e.g. new asset): fetch and add
        return fetch(req).then(function(response) {
          if (response.ok) {
            var clone = response.clone();
            caches.open(OCR_FILES.indexOf(req.url) >= 0 ? OCR_CACHE : SHELL_CACHE).then(function(c) { c.put(req.url, clone); });
          }
          return response;
        });
      })
    );
  } else {
    // ── External / CDN resources: cache-first ────
    // PDF.js, Tesseract workers, fonts, etc.
    // If cached, return from cache immediately (100% offline).
    // If not cached, fetch from network with mode: 'cors' and cache for offline.
    e.respondWith(
      caches.match(req).then(function(cached) {
        if (cached) return cached;
        return fetch(req.url, { mode: 'cors' }).then(function(response) {
          if (response && (response.ok || response.status === 0 || response.type === 'opaque')) {
            var clone = response.clone();
            caches.open(RUNTIME_CACHE).then(function(c) { c.put(req.url, clone); });
          }
          return response;
        });
      })
    );
  }
});

// ── Message: force update ────────────────────────────────────
// App can send { type: 'SKIP_WAITING' } to force a waiting SW active.
self.addEventListener('message', function(e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
