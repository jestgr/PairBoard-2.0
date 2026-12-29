'use strict';

// Find similar and Compare, as the Android app does them.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip } = require('./card_page.js');

const c = load();
const t = (number, cities, more) => trip(Object.assign({ id: 'p' + number, number, layoverStations: cities }, more));
const like = (n, all) => { const r = c.similarTrips(all, n); return r && Array.from(r, (p) => p.number); };

test('same length, at least half of its cities; itself first, then shared cities, then pay', () => {
  const all = [t('1', ['XXE', 'XXF']), t('2', ['XXA', 'XXD'], { payTL: 20 }), t('4', ['XXA', 'XXC'], { days: 4 }),
    t('5', ['XXC', 'XXD'], { payTL: 30 }), t('6', ['XXC', 'XXA'], { payTL: 1 }), t('9001', ['XXA', 'XXC'])];
  assert.deepStrictEqual(like('9001', all), ['9001', '6', '5', '2']);
});

test('one of three cities is less than half; a city twice counts once', () => {
  const all = [t('1', ['XXA', 'XXB', 'XXC']), t('2', ['XXA']), t('3', ['XXA', 'XXB']), t('4', ['XXA', 'XXA'])];
  assert.deepStrictEqual(like('1', all), ['1', '3']);
  assert.deepStrictEqual(like('4', all), ['4', '1', '2', '3']);
});

test('turns: other turns of the same length; a trip that isn\'t there: nothing', () => {
  const all = [t('1', []), t('2', [], { payTL: 5 }), t('3', ['XXA']), t('4', [], { payTL: 50 })];
  assert.deepStrictEqual(like('1', all), ['1', '4', '2']);
  assert.strictEqual(like('77', all), null);
});

test('compare: more pay, credit and pay per duty hour, less block and time away; equal or missing: no mark', () => {
  const a = t('1', [], { payTL: 10, creditHours: 9, blockHours: 8, tafbHours: 40, tafbRaw: '40.00' });
  const b = t('2', [], { payTL: 12, creditHours: 9, blockHours: 0, tafbHours: 50.5, tafbRaw: '50.30' });
  const rows = Object.fromEntries(plain(c.compareRows(a, b)).map((r) => [r.what, r]));
  assert.strictEqual(rows.Pay.better, 'b');
  assert.strictEqual(rows.Credit.better, null);
  assert.deepStrictEqual([rows.Block.b, rows.Block.better], ['—', null]);
  assert.deepStrictEqual([rows['Time away from base'].a, rows['Time away from base'].better], ['40.00', 'a']);
  assert.strictEqual(Object.values(plain(c.compareRows(b, a))).find((r) => r.what === 'Pay').better, 'a');
});
