'use strict';

// The short-rest limit and the three extra ways to sort, as in the Android app.

const test = require('node:test');
const assert = require('node:assert');
const { html, load, trip } = require('./card_page.js');

const withLimit = (v) => load({ PB: { settings: { get: (k, d) => (k === 'shortRest' && v !== undefined ? v : d), schema: {} } } });
const short = (c) => Array.from(c.tripFace(trip(), ['2026-12-02'], null, null, c.shortRestLimit()).layovers, (l) => l.short);

test('limit: 12:00 unless chosen; half hours from 8:00 to 24:00; nonsense is the default', () => {
  assert.deepStrictEqual([undefined, 480, 1440, 60, 5000, 619, 'x', null].map((v) => withLimit(v).shortRestLimit()), [720, 480, 1440, 480, 1440, 600, 720, 720]);
});

test('a rest under the limit is short, one of exactly the limit isn\'t', () => {
  assert.deepStrictEqual(short(withLimit()), [false, true]);         // 12:00 and 10:30
  assert.deepStrictEqual(short(withLimit(630)), [false, false]);
  assert.deepStrictEqual(short(withLimit(750)), [true, true]);
});

test('credit per day, shortest TAFB, earliest check-in; unknown last', () => {
  const c = load(), t = (number, days, creditHours, tafbHours, checkIn) => ({ number, days, creditHours, tafbHours, checkIn });
  const all = [t('1', 4, 20, 80, '17.00'), t('2', 1, 6, 9, '05.30'), t('3', 2, 11, 0, ''), t('4', 0, 9, 30, '05.05')];
  const by = (k) => all.slice().sort((a, b) => c.extraSort(k, a, b)).map((p) => p.number).join('');
  assert.strictEqual(by('credit-day'), '2314');
  assert.strictEqual(by('tafb-asc'), '2413');
  assert.strictEqual(by('checkin-asc'), '4213');
  assert.strictEqual(c.extraSort('number', all[0], all[1]), null);
  for (const k of ['credit-day', 'tafb-asc', 'checkin-asc']) assert.ok(html.includes('<option value="' + k + '">'), k);
});
