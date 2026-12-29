'use strict';

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, load, grab, plain } = require('./rotation_page.js');
const { PLANNED } = require('./trips.js');

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const meta = (year, month, more) => Object.assign({ start: new Date(year, month - 1, 1), end: new Date(year, month, 0), bidMonth: MON[month - 1], base: 'NYC', aircraft: '73N' }, more);
const trips = (c, tag) => c.parsePairings(PLANNED.replace('HOTEL  NAME', 'HOTEL  ' + tag), 'CA').pairings;
const kept = async (c) => plain((await c.PB.keptPackages.list()).value.map((p) => p.key));

test('the loaded package and the 3 periods before it; the oldest goes', async () => {
  const c = load();
  for (const m of [8, 9, 10, 11, 12]) assert.strictEqual((await c.PB.keptPackages.keep(meta(2026, m), trips(c, 'M' + m))).ok, true);
  assert.deepStrictEqual(await kept(c), [12, 11, 10, 9].map((m) => `2026-${String(m).padStart(2, '0')}|NYC|73N|CA`));
  const p = (await c.PB.keptPackages.list()).value[3];
  assert.deepStrictEqual([p.start, p.end, p.trips.length, p.trips[0].number, p.trips[0].tripDays.length], ['2026-09-01', '2026-09-30', 1, '9001', 2]);
  assert.ok(p.trips[0].rawBlock.length > 5);
});

test('the same period again replaces its own copy; two categories stay apart', async () => {
  const c = load(), k = c.PB.keptPackages;
  await k.keep(meta(2026, 12), trips(c, 'OLD'));
  await k.keep(meta(2026, 12), trips(c, 'NEW'));
  await k.keep(meta(2026, 12, { base: 'ATL' }), trips(c, 'NEW'));
  await k.keep(meta(2026, 12), trips(c, 'NEW'));                    // every start of the app does this
  const all = (await k.list()).value;
  assert.deepStrictEqual(plain(all.map((p) => p.key)), ['2026-12|ATL|73N|CA', '2026-12|NYC|73N|CA']);
  assert.match(JSON.stringify(all[1].trips), /HOTEL {2}NEW/);
});

test('loading an older package does not push out a newer one', async () => {
  const c = load();
  for (const m of [10, 11, 12, 7]) await c.PB.keptPackages.keep(meta(2026, m), trips(c, 'M' + m));
  assert.strictEqual((await kept(c)).length, 4);
  await c.PB.keptPackages.keep(meta(2027, 1), trips(c, 'M1'));
  assert.deepStrictEqual((await kept(c)).map((k) => k.slice(0, 7)), ['2027-01', '2026-12', '2026-11', '2026-10']);
});

test('storage that fails, is full or never answers: an answer, no error, what was kept stays', async () => {
  for (const broken of ['open', 'hang']) {
    const c = load({ broken });
    assert.strictEqual((await c.PB.keptPackages.keep(meta(2026, 12), trips(c, 'A'))).ok, false, broken);
    assert.strictEqual((await c.PB.keptPackages.list()).ok, false, broken);
  }
  const c = load();
  for (const m of [8, 9, 10, 11]) await c.PB.keptPackages.keep(meta(2026, m), trips(c, 'M' + m));
  c.indexedDB.broken = 'full';
  assert.strictEqual((await c.PB.keptPackages.keep(meta(2026, 12), trips(c, 'A'))).ok, false);
  c.indexedDB.broken = null;
  assert.strictEqual((await kept(c)).length, 4);
});

test('nothing loaded, or a package without a period: nothing kept, no error', async () => {
  const c = load();
  for (const [m, p] of [[meta(2026, 12), []], [meta(2026, 12), undefined], [{ start: null, end: null }, trips(c, 'A')], [null, trips(c, 'A')]]) {
    assert.strictEqual((await c.PB.keptPackages.keep(m, p)).ok, true);
  }
  assert.deepStrictEqual(await kept(c), []);
});

test('a package without printed dates gets the year nearest to today', () => {
  const day = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  const c = load({ now: '2026-12-20T12:00:00' });
  const jan = c.packageMeta({ bidMonth: 'JAN' }), dec = c.packageMeta({ bidMonth: 'DEC', bidPeriodStart: '', bidPeriodEnd: '' });
  assert.deepStrictEqual([day(jan.start), day(jan.end), day(dec.start)], [[2026, 12, 31], [2027, 1, 30], [2026, 11, 30]]);
  assert.deepStrictEqual(day(c.packageMeta({ bidMonth: 'DEC', bidPeriodStart: '2025-12-01', bidPeriodEnd: '2025-12-31' }).start), [2025, 12, 1]);
});

// ── The import: the old package is kept before it is erased, from the values saved with it ──
function importer(c, disk) {
  const row = (rows, key) => ({ key, rows: new Map(rows.map((r) => [r[key], r])) });
  disk.pairboard_db = { version: 1, stores: {
    pairings: row(trips(c, 'NOVEMBER').map((p) => JSON.parse(JSON.stringify(p))), 'id'),
    meta: row([['bidMonth', 'NOV'], ['bidPeriodStart', '2026-10-31'], ['bidPeriodEnd', '2026-11-29'], ['baseCityCode', 'NYC'], ['aircraftCode', '73N'], ['seat', 'FO']]
      .map(([key, value]) => ({ key, value })), 'key') } };
  vm.runInContext(`var STORE_PAIRINGS = 'pairings', STORE_META = 'meta';
    var _openImportDB = () => new Promise((ok, no) => { const r = indexedDB.open('pairboard_db', 1); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });` + grab('keepOldPackage'), c);
}

test('import over an old package from before the update: it is kept with its own period and seat', async () => {
  const disk = {}, c = load({ disk });
  importer(c, disk);
  assert.strictEqual(plain(await c.keepOldPackage()).ok, true);
  assert.deepStrictEqual(await kept(c), ['2026-11|NYC|73N|CA']);            // the seat of its trips: the wizard saves the new seat first
  assert.strictEqual(disk.pairboard_db.version, 1);
  assert.strictEqual(disk.pairboard_db.stores.pairings.rows.size, 1, 'the app\'s own data is only read');
});

test('keeping fails: the import gets an answer and goes on', async () => {
  const disk = {}, c = load({ disk });
  importer(c, disk);
  c.indexedDB.broken = 'full';
  assert.strictEqual((await c.keepOldPackage()).ok, false);
  delete c.PB.keptPackages;
  assert.strictEqual((await c.keepOldPackage()).ok, false);
  const src = grab('processPDF');
  assert.ok(src.indexOf('await keepOldPackage()') > 0 && src.indexOf('await keepOldPackage()') < src.indexOf('dbClear(STORE_PAIRINGS)'));
});

test('pairboard_db stays at version 1 everywhere', () => {
  const opens = html.match(/indexedDB\.open\([^)]*\)/g);
  assert.deepStrictEqual(opens.sort(), ['indexedDB.open(DB, 1)', 'indexedDB.open(DB_NAME, DB_VERSION)', 'indexedDB.open(IMPORT_DB_NAME, IMPORT_DB_VERSION)', "indexedDB.open('pairboard_db', 1)", "indexedDB.open('pairboard_pdf', 1)"].sort());
  assert.match(html, /var DB_VERSION +=? *= 1;/);
  assert.match(html, /const IMPORT_DB_VERSION = 1;/);
});
