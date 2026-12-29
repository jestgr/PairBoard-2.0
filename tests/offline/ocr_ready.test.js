'use strict';

// Screenshot reading: the app says what is really in the browser's cache, gets it only on a tap, and says when that failed.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', '..');
const html = fs.readFileSync(process.env.PB_HTML || path.join(dir, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const code = cut('PB.version = {', 'PB.forceUpdate') + cut('PB.offlineAssets = (function', 'PB.escapeHtml =');
const FILES = ['tesseract.min.js', 'worker.min.js', 'tesseract-core.wasm.js', 'eng.traineddata.gz'];
const BASE = 'https://example.test/PairBoard-2.0/', url = (f) => BASE + 'vendor/tesseract/' + f;

function element() { return { innerHTML: '', className: '', style: {}, setAttribute() {}, button: { onclick: null }, querySelector(s) { return s === '[data-ocr-get]' ? (this.innerHTML.includes('data-ocr-get') ? this.button : null) : s === '.ocr-percent' ? (this.innerHTML.includes('ocr-percent') ? {} : null) : null; } }; }
// disk: { cacheName: { url: size } }
function load({ disk = {}, noCaches, full, net = 'up', flags = {} } = {}) {
  const line = element(), modal = {}, ids = {}, fetched = [];
  const el = (id) => (ids[id] = ids[id] || { id, style: {}, classList: { remove: () => { modal.shown = true; }, add: () => { modal.shown = false; } }, querySelectorAll: () => [] });
  const root = { querySelectorAll: (s) => (s === '[data-ocr-line]' ? [line] : []) };
  const at = (u) => new URL(u, BASE).href;
  const open = (n) => { disk[n] = disk[n] || {}; return { match: async (u) => (disk[n][at(u)] != null ? { ok: true } : undefined), put: async (u) => { if (full) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); disk[n][at(u)] = 1; }, delete: async (u) => delete disk[n][at(u)] }; };
  const c = { console, setTimeout, URL, Blob, localStorage: { getItem: (k) => flags[k] ?? null, setItem: (k, v) => { flags[k] = String(v); }, removeItem: (k) => { delete flags[k]; } },
    PB: {}, document: { querySelectorAll: root.querySelectorAll, getElementById: el },
    Response: class { constructor(b) { this.b = b; } },
    fetch: async (u) => { fetched.push(u); if (net === 'down') throw new TypeError('Failed to fetch'); if (net === '404') return { ok: false, status: 404 }; return { ok: true, headers: { get: () => null }, blob: async () => ({ size: 10 }) }; } };
  c.window = c; c.location = { href: BASE, protocol: 'https:' };
  if (!noCaches) c.caches = { open: async (n) => open(n), keys: async () => Object.keys(disk), delete: async (n) => delete disk[n], match: async (u) => { for (const n of Object.keys(disk)) { const r = await open(n).match(u); if (r) return r; } } };
  vm.createContext(c); vm.runInContext(code, c);
  return { c, line, root, disk, fetched, modal, ids, flags, A: c.PB.offlineAssets, say: () => line.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
}
const all = (n = 'pb-shell-v2.0.30') => ({ [n]: Object.fromEntries(FILES.map((f) => [url(f), 1])) });
const settle = () => new Promise((r) => setTimeout(r, 30));

test('ready only when all four files are there', async () => {
  const p = load({ disk: all() });
  await p.A.showOcrLines(p.root);
  assert.strictEqual(p.say(), 'Screenshot reading: ready');
  const half = all(); delete half['pb-shell-v2.0.30'][url('eng.traineddata.gz')];
  const q = load({ disk: half });
  await q.A.showOcrLines(q.root);
  assert.match(q.say(), /not on this phone yet Get it now \(15 MB\)/);
});

test('a remembered flag doesn\'t count, nor does a copy from another address', async () => {
  const p = load({ flags: { pb_offline_bundle_tesseract: 'true' }, disk: { 'pb-runtime-v2.0.30': { 'https://cdn.jsdelivr.net/npm/tesseract.js@4.1.1/dist/tesseract.min.js': 1 } } });
  await p.A.showOcrLines(p.root);
  assert.match(p.say(), /not on this phone yet/);
});

test('files an older version stored count too; when the phone cleared them, it says so', async () => {
  const p = load({ disk: all('pb-shell-v2.0.27') });
  await p.A.showOcrLines(p.root);
  assert.match(p.say(), /ready/);
  delete p.disk['pb-shell-v2.0.27'];
  await p.A.showOcrLines(p.root);
  assert.match(p.say(), /not on this phone yet/);
});

test('nothing is downloaded without a tap; the tap gets what is missing, into the cache an update leaves alone', async () => {
  const some = all(); delete some['pb-shell-v2.0.30'][url('worker.min.js')];
  const p = load({ disk: some });
  await p.A.showOcrLines(p.root); await settle();
  assert.deepStrictEqual(p.fetched, []);
  p.line.button.onclick({ stopPropagation() {} });
  assert.match(p.say(), /getting it… 0%/);
  await settle();
  assert.deepStrictEqual(p.fetched, [url('worker.min.js')]);
  assert.strictEqual(p.say(), 'Screenshot reading: ready');
  assert.deepStrictEqual(Object.keys(p.disk['pb-ocr-v1']), [url('worker.min.js')]);
});

for (const [name, opts, words] of [['no connection', { net: 'down' }, /didn't arrive.*No connection/], ['the server says no', { net: '404' }, /didn't arrive.*404/], ['the phone is full', { full: true }, /didn't arrive.*isn't enough room/]]) {
  test('a failed download is said, and can be tried again: ' + name, async () => {
    const p = load(opts);
    await p.A.showOcrLines(p.root);
    p.line.button.onclick({ stopPropagation() {} });
    await settle();
    assert.match(p.say().replace(/&#39;/g, "'"), words);
    assert.match(p.say(), /Try again/);
  });
}

test('a browser that can\'t keep files: never "ready"', async () => {
  const p = load({ noCaches: true });
  await p.A.showOcrLines(p.root);
  assert.match(p.say(), /only with a connection/);
});

test('the start question: says what doesn\'t work without it; after "Later" the line stays', async () => {
  const p = load();
  p.A.checkAndPromptOnBoot(); await settle();
  assert.strictEqual(p.modal.shown, true);
  assert.match(p.ids['pb-offline-modal-body'].innerHTML, /screenshots can&#39;t be read when you&#39;re offline/);
  p.ids['pb-offline-later-btn'].onclick();
  assert.strictEqual(p.modal.shown, false);
  p.modal.shown = null;
  p.A.checkAndPromptOnBoot(); await settle();
  assert.strictEqual(p.modal.shown, null, 'not asked again for a day');
  await p.A.showOcrLines(p.root);
  assert.match(p.say(), /not on this phone yet/);
});

test('the start question stores each file once', async () => {
  const p = load();
  await p.A.downloadBundles(['tesseract', 'pdfjs']);
  const stored = Object.entries(p.disk).flatMap(([n, c]) => Object.keys(c).map((u) => n.replace(/v[\d.]+$/, '') + ' ' + u.split('/').pop()));
  assert.deepStrictEqual(stored.sort(), FILES.map((f) => 'pb-ocr- ' + f).concat('pb-shell- pdf.min.js', 'pb-shell- pdf.worker.min.js').sort());
});

test('"update now" keeps the screenshot reader, also what an older version stored', async () => {
  const p = load({ disk: all('pb-shell-v2.0.27') });
  await p.A.dropCaches();
  assert.deepStrictEqual(Object.keys(p.disk), ['pb-ocr-v1']);
  assert.strictEqual(Object.keys(p.disk['pb-ocr-v1']).length, 4);
  assert.deepStrictEqual(p.fetched, []);
});

test('the line stands at all screenshot buttons, sizes and versions are right', () => {
  assert.strictEqual((html.match(/'<div data-ocr-line/g) || []).length, 4, 'Rotation, FAR 117, coverage page and its window');
  for (const f of FILES) assert.ok(html.includes("'./vendor/tesseract/" + f + "': " + fs.statSync(path.join(dir, 'vendor/tesseract', f)).size), f);
  const v = vm.runInNewContext('PB = {};' + cut('PB.version = {', 'PB.forceUpdate') + 'PB.version.toString()');
  assert.ok(sw.includes("CACHE_VERSION  = 'v" + v + "'"), 'PB.version and CACHE_VERSION are the same');
});
