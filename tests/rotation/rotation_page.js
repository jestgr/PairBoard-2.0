'use strict';

// The Rotation check's code out of index.html in a Node sandbox: reader, search, comparison, kept packages, and the
// app's own package parser and trip dates. PB_HTML = another index.html to run it on.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const L = html.split('\n');

function grab(name) {
  const i = L.findIndex((l) => new RegExp('^\\s*(async )?function ' + name + '\\(').test(l));
  if (i < 0) throw new Error('not in index.html: ' + name);
  let j = i;
  while (L[j] !== L[i].match(/^\s*/)[0] + '}') j++;
  return L.slice(i, j + 1).join('\n');
}
function block(startText) {
  const a = html.indexOf(startText);
  if (a < 0) throw new Error('not in index.html: ' + startText);
  return html.slice(a, html.indexOf('\n})();', a) + 6);
}
const aptAt = html.indexOf('window.APTTZ={');
const zones = block('PB.legacy.far117 = (function') + '\n' + block(html.slice(html.lastIndexOf('\n(function', aptAt) + 1, aptAt));
const schedule = html.slice(html.indexOf('var DELTA_BID_SCHEDULE = {'), html.indexOf('function deriveBidPeriodFromMonth'));

// A small stand-in for IndexedDB: the calls the page uses, kept between load()s through `disk`.
// broken: 'open' | 'hang' | 'full'
function fakeIndexedDB(disk, broken) {
  const later = (f) => setImmediate(f);
  const req = (work) => { const r = {}; later(() => { r.result = work(); if (r.onsuccess) r.onsuccess({ target: r }); }); return r; };
  return {
    broken,
    open(name, version) {
      const self = this, r = {};
      later(() => {
        if (self.broken === 'hang') return;
        if (self.broken === 'open') { r.error = new Error('not allowed'); r.onerror({ target: r }); return; }
        const fresh = !disk[name], d = disk[name] = disk[name] || { version, stores: {} };
        const db = {
          close() {},
          createObjectStore(n, o) { d.stores[n] = { key: o.keyPath, rows: new Map() }; },
          transaction(names) {
            const tx = { error: null }, before = {};
            [].concat(names).forEach((n) => { before[n] = new Map(d.stores[n].rows); });
            let open = 0, failed = false;
            const track = (work) => {
              open++;
              const q = req(() => work());
              later(() => later(() => later(() => { if (--open === 0) finish(); })));
              return q;
            };
            const finish = () => {
              if (failed) { Object.keys(before).forEach((n) => { d.stores[n].rows = before[n]; }); tx.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); if (tx.onabort) tx.onabort(); } else if (tx.oncomplete) tx.oncomplete();
            };
            tx.objectStore = (n) => ({
              getAll: () => track(() => structuredClone([...d.stores[n].rows.values()])),
              get: (k) => track(() => structuredClone(d.stores[n].rows.get(k))),
              put: (v) => track(() => { if (self.broken === 'full') failed = true; else d.stores[n].rows.set(v[d.stores[n].key], structuredClone(v)); }),
              delete: (k) => track(() => { d.stores[n].rows.delete(k); }),
              clear: () => track(() => { d.stores[n].rows.clear(); }),
            });
            return tx;
          },
        };
        r.result = db;
        if (fresh && r.onupgradeneeded) r.onupgradeneeded({ target: r });
        r.onsuccess({ target: r });
      });
      return r;
    },
  };
}

function load(opts = {}) {
  const c = { console, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 30)), clearTimeout, appState: Object.assign({ pairings: [] }, opts.state), PB: { legacy: {}, pairings: {} } };
  c.window = c;
  c.indexedDB = fakeIndexedDB(opts.disk || {}, opts.broken);
  vm.createContext(c);
  if (opts.now) {
    vm.runInContext(`{ const R = Date, now = ${JSON.stringify(opts.now)}; Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now); } }; }`, c);
  }
  vm.runInContext(zones, c);
  vm.runInContext(schedule + ['parseBPDate', 'localDKey', 'deriveBidPeriodFromMonth', 'bidPeriodRange', 'dateToKey', 'packageDate', 'tripDayRule', 'tripEffective',
    'computeOccurrences', 'packageMeta', 'parsePairings'].map(grab).join('\n') +
    '\nPB.pairings = { localDKey, packageDate, computeOccurrences, packageMeta };', c);
  vm.runInContext(block('PB.keptPackages = (function') + '\n' + block('PB.pdfStore = (function') + '\n' + block('PB.rotationCheck = (function'), c, { filename: 'index.html#rotation' });
  vm.runInContext(html.slice(html.indexOf('PB.mapData = {'), html.indexOf('PB.rotationView = (function')) + '\n' + block('PB.rotationView = (function'), c, { filename: 'index.html#view' });
  c.RC = c.PB.rotationCheck;
  c.RV = c.PB.rotationView;
  c.read = (text, o) => c.RC.read(text, Object.assign({ today: new Date(2026, 11, 28) }, o));
  // one rotation, read without an error
  c.one = (text, o) => { const r = c.read(text, o); if (r.error || r.rotations.length !== 1) throw new Error(r.error || 'rotations: ' + r.rotations.length); return r.rotations[0]; };
  // a kept package out of made-up package text
  c.pack = (text, p) => {
    const trips = c.parsePairings(text, (p && p.seat) || 'CA').pairings;
    return Object.assign({ key: 'k', month: '2026-12', start: '2026-12-01', end: '2026-12-31', base: 'NYC', aircraft: '73N', seat: 'CA' }, p, { trips });
  };
  c.against = (flownText, packText, o) => {
    const r = c.one(flownText, o), f = c.RC.find(r.number, r.start, [c.pack(packText, o && o.pack)], r);
    if (f.matches.length !== 1) throw new Error('matches: ' + f.matches.length);
    return c.RC.compare(c.RC.fromPackage(f.matches[0].trip, r.start), c.RC.fromText(r));
  };
  return c;
}

module.exports = { html, load, grab, plain: (x) => JSON.parse(JSON.stringify(x)) };
