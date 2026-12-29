'use strict';

// The ranking dots: formula, ties, no value, words and colours, as in the Android app's TripFaceTest.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip } = require('./card_page.js');

const c = load();
const m = (key) => c.RANKED.find((x) => x.key === key);
const trips = (...pay) => pay.map((v, i) => trip({ id: 'r_' + i, number: String(i), payTL: v }));
const pays = (...pay) => { const all = trips(...pay); return all.map((p) => plain(c.rankOf(p, all, m('pay')))); };
const pct = (...pay) => pays(...pay).map((r) => r && r.pct);

test('best 100, worst 0, equal trips left out, only the true ends reach the ends', () => {
  assert.deepStrictEqual(pct(5, 6, 7), [0, 50, 100]);
  assert.deepStrictEqual(pct(5, 5, 7), [0, 0, 100]);
  assert.deepStrictEqual(pct(5, 7, 7), [0, 100, 100]);
  assert.deepStrictEqual(pays(5, 6, 6, 7)[1], { worse: 1, better: 1, same: 1, pct: 50 });
  const many = pct(...Array.from({ length: 1001 }, (_, i) => i + 1));
  assert.deepStrictEqual([many[0], many[1], many[999], many[1000]], [0, 1, 99, 100]);
});

test('no dot: all equal, alone, or the package gives no value (0), which isn\'t compared either', () => {
  assert.deepStrictEqual(pct(6, 6, 6), [null, null, null]);
  assert.deepStrictEqual(pct(6), [null]);
  const r = pays(0, 6, 7);
  assert.strictEqual(r[0], null);
  assert.deepStrictEqual(r[1], { worse: 0, better: 1, same: 0, pct: 0 });
});

test('only trips of the same length count; less block and time away is better', () => {
  const p = trip(), cheap = trip({ id: '2', payTL: 5 }), long = trip({ id: '3', days: 4, payTL: 99 });
  assert.deepStrictEqual(plain(c.rankOf(p, [p, cheap, long], m('pay'))), { worse: 1, better: 0, same: 0, pct: 100 });
  const more = trip({ id: '4', blockHours: 12, tafbHours: 60 }), two = [p, more];
  for (const k of ['block', 'tafb']) assert.deepStrictEqual(two.map((x) => c.rankOf(x, two, m(k)).pct), [100, 0], k);
});

test('a new package gives new ranks', () => {
  const p = trip(), a = [p, trip({ id: '2', payTL: 5 })], b = [p, trip({ id: '2', payTL: 50 })];
  assert.strictEqual(c.rankOf(p, a, m('pay')).pct, 100);
  assert.strictEqual(c.rankOf(p, b, m('pay')).pct, 0);
});

test('the words give the real counts', () => {
  const t = (what, v, w, b, s, more, days) => c.rankText(what, v, { worse: w, better: b, same: s }, more, days);
  assert.strictEqual(t('Credit', '6.01', 18, 6, 2, true, 1), 'Credit 6.01: more than 18 of the other 26 one-day trips (2 the same)');
  assert.strictEqual(t('Block', '5.00', 0, 4, 0, false, 3), 'Block 5.00: less than 0 of the other 4 three-day trips');
  assert.strictEqual(t('Pay', '6.00', 0, 0, 3, true, 2), 'Pay 6.00: the same as all 3 other two-day trips');
  assert.strictEqual(t('Pay', '6.00', 1, 0, 0, true, 2), 'Pay 6.00: more than 1 of the 1 other two-day trip');
  assert.strictEqual(t('Pay', '6.00', 0, 0, 0, true, 4), 'Pay 6.00: no other four-day trip to compare with');
  assert.strictEqual(c.rankText('Pay', '6.00', null, true, 4), 'Pay 6.00');
});

test('colours: red, yellow, green; smooth, never dull; an edge that shows', () => {
  assert.deepStrictEqual([0, 50, 100].map((r) => c.rankColor(r, 'light')), ['#DC2626', '#FACC15', '#16A34A']);
  assert.deepStrictEqual([0, 50, 100].map((r) => c.rankColor(r, 'dark')), ['#FF453A', '#FFD60A', '#30D158']);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (const theme of ['light', 'dark']) for (let r = 0; r <= 100; r++) {
    const a = c.rankColor(r, theme);
    assert.match(a, /^#[0-9A-F]{6}$/);
    assert.ok(Math.max(...rgb(a)) >= 0xA0, theme + ' dull at ' + r);
    if (r < 100) rgb(c.rankColor(r + 1, theme)).forEach((x, i) => assert.ok(Math.abs(x - rgb(a)[i]) <= 10, theme + ' jump at ' + r));
  }
  assert.strictEqual(c.rankEdge('#FACC15'), '#B4930F');
});
