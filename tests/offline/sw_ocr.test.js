'use strict';

// The service worker over an app update: the screenshot reader's files (15 MB) stay, moved out of the old version's cache,
// each stored once; everything else of the old version goes. Runs sw.js itself against a small stand-in for the Cache API.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', '..');
const code = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const BASE = 'https://example.test/PairBoard-2.0/';
const at = (u) => new URL(typeof u === 'string' ? u : u.url, BASE).href;
const FILES = ['tesseract.min.js', 'worker.min.js', 'tesseract-core.wasm.js', 'eng.traineddata.gz'].map((f) => 'vendor/tesseract/' + f);
const OCR = code.match(/OCR_CACHE\s*=\s*'([^']+)'/)[1];
const VERSION = code.match(/CACHE_VERSION\s*=\s*'([^']+)'/)[1];

// disk: { cache: { url: body } }; full(name, url) → true = this put is refused
function worker(disk, { full = () => false } = {}) {
  const on = {}, net = [], peak = { copies: 0 };
  const res = (body) => ({ ok: true, body, clone() { return res(body); } });
  const cache = (n) => ({
    match: async (u) => (disk[n] && disk[n][at(u)] != null ? res(disk[n][at(u)]) : undefined),
    put: async (u, r) => {
      if (full(n, at(u))) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      (disk[n] = disk[n] || {})[at(u)] = r.body;
      const all = Object.values(disk).reduce((k, c) => k + Object.keys(c).filter((x) => x.includes('vendor/tesseract')).length, 0);
      peak.copies = Math.max(peak.copies, all);
    },
    delete: async (u) => { const had = at(u) in disk[n]; delete disk[n][at(u)]; return had; },
    keys: async () => Object.keys(disk[n]).map((url) => ({ url })),
    addAll: async (list) => { for (const u of list) disk[n][at(u)] = 'new'; },
  });
  const caches = {
    open: async (n) => { disk[n] = disk[n] || {}; return cache(n); },
    keys: async () => Object.keys(disk),
    delete: async (n) => delete disk[n],
    match: async (u) => { for (const n of Object.keys(disk)) { const r = await cache(n).match(u); if (r) return r; } },
  };
  const c = { console, URL, Promise, caches, fetch: async (u) => { net.push(at(u)); return res('net'); },
    self: { location: { origin: 'https://example.test', href: BASE + 'sw.js' }, registration: { scope: BASE }, addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } } };
  vm.createContext(c); vm.runInContext(code, c);
  const run = async (type, e = {}) => { let p; on[type](Object.assign({ waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; } }, e)); return p; };
  return { disk, net, peak, update: async () => { await run('install'); await run('activate'); },
    get: (u) => run('fetch', { request: { method: 'GET', mode: 'no-cors', url: at(u) } }) };
}
const old = (v = '2.0.28', copies = ['pb-shell-v', 'pb-runtime-v']) => {
  const d = {};
  copies.forEach((n) => { d[n + v] = Object.fromEntries(FILES.map((f) => [at(f), 'ocr:' + f])); });
  Object.assign(d['pb-shell-v' + v], { [at('./index.html')]: 'old page', [at('vendor/pdfjs/pdf.min.js')]: 'pdf' });
  d['pb-runtime-v' + v]['https://cdn.jsdelivr.net/npm/tesseract.js@4.1.1/dist/tesseract.min.js'] = 'copy';
  return d;
};

test('update from the live version: files moved, stored once, nothing downloaded', async () => {
  const w = worker(old());
  await w.update();
  assert.deepStrictEqual(Object.keys(w.disk).sort(), [OCR, 'pb-shell-' + VERSION].sort());
  assert.deepStrictEqual(w.disk[OCR], Object.fromEntries(FILES.map((f) => [at(f), 'ocr:' + f])));
  assert.deepStrictEqual(w.net, []);
  assert.strictEqual(w.disk['pb-shell-' + VERSION][at('./index.html')], 'new');
});

test('one file at a time: never a second full set beside the old ones', async () => {
  const w = worker(old());
  await w.update();
  assert.ok(w.peak.copies <= 9, 'at most one extra copy: ' + w.peak.copies);
});

test('the next update leaves them alone', async () => {
  const w = worker(old());
  await w.update();
  w.disk['pb-shell-v9.9.9'] = { [at('./index.html')]: 'x' };
  const before = JSON.stringify(w.disk[OCR]);
  w.peak.copies = 0;
  await w.update();
  assert.strictEqual(JSON.stringify(w.disk[OCR]), before);
  assert.strictEqual(w.peak.copies, 0, 'not written again');
});

test('phone too full to move a file: the old copy stays, but never the old page; the next update tries again', async () => {
  let full = true;
  const w = worker(old(), { full: (n, u) => full && n === OCR && u.endsWith('eng.traineddata.gz') });
  await w.update();
  const kept = Object.keys(w.disk).filter((n) => n !== OCR && n !== 'pb-shell-' + VERSION);
  assert.strictEqual(kept.length, 1);
  assert.deepStrictEqual(Object.keys(w.disk[kept[0]]), [at('vendor/tesseract/eng.traineddata.gz')]);
  assert.strictEqual((await w.get('vendor/tesseract/eng.traineddata.gz')).body, 'ocr:vendor/tesseract/eng.traineddata.gz');
  full = false;
  await w.update();
  assert.strictEqual(Object.keys(w.disk[OCR]).length, 4);
  assert.strictEqual(w.disk[kept[0]], undefined);
});

test('half a set is moved as it is; no files: no error', async () => {
  const d = old('2.0.27', ['pb-shell-v', 'pb-runtime-v']);
  delete d['pb-shell-v2.0.27'][at(FILES[3])]; delete d['pb-runtime-v2.0.27'][at(FILES[3])];
  const w = worker(d);
  await w.update();
  assert.strictEqual(Object.keys(w.disk[OCR]).length, 3);
  const none = worker({ 'pb-shell-v2.0.1': { [at('./index.html')]: 'x' } });
  await none.update();
  assert.deepStrictEqual(Object.keys(none.disk).filter((n) => n !== OCR), ['pb-shell-' + VERSION]);
});

test('a reader file fetched while in use goes into the kept cache, other files into the version\'s own', async () => {
  const w = worker({});
  await w.update();
  await w.get(FILES[0]); await w.get('vendor/pdfjs/pdf.min.js');
  await new Promise((r) => setTimeout(r, 5));
  assert.deepStrictEqual(Object.keys(w.disk[OCR]), [at(FILES[0])]);
  assert.ok(at('vendor/pdfjs/pdf.min.js') in w.disk['pb-shell-' + VERSION]);
});

test('the page and the service worker use the same cache name, and the name changes with the files', () => {
  assert.strictEqual(html.match(/OCR_CACHE = '([^']+)'/)[1], OCR);
  // The files' sizes when pb-ocr-v1 was made. Other files = a new name in sw.js and index.html, and new sizes here.
  const sizes = { 'pb-ocr-v1': [67943, 100861, 3880904, 10923060] };
  assert.deepStrictEqual(FILES.map((f) => fs.statSync(path.join(dir, f)).size), sizes[OCR]);
});
