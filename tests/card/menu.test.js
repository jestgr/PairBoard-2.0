'use strict';

// The card's "⋯" menu: the shared text (same as the Android app's TripTextTest), the star's steps, the bid line.

const test = require('node:test');
const assert = require('node:assert');
const { html, load, plain, trip } = require('./card_page.js');

test('the trip as text; dates left out aren\'t in it', () => {
  const c = load();
  assert.strictEqual(c.tripText(trip(), ['2026-12-30']), '#9001 · 3-day · Dec 30\nBAS 17:00 · XXA (rest 12:00) → 09:00 · XXC (rest 10:30) → 06:00 · BAS 09:30\nPay 10.00 · Credit 9.00 · 9.00 blk · TAFB 40.00');
  c.appState.excludedOccurrences = new Map([['9001', new Set(['2026-12-09'])]]);
  assert.match(c.tripText(trip(), ['2026-12-02', '2026-12-09', '2026-12-16']), /^#9001 · 3-day · Dec 2, Dec 16\n/);
});

test('a trip without flights still has a text', () => {
  assert.strictEqual(load().tripText(trip({ tripDays: [], effectiveStart: 'DEC 02', effectiveEnd: 'DEC 30' }), []), '#9001 · 3-day · DEC 02–DEC 30\nPay 10.00 · Credit 9.00 · 9.00 blk · TAFB 40.00');
});

test('Best and Maybe from any star', () => {
  for (const from of [0, 1, 2]) for (const to of [0, 1, 2]) {
    let tier = from;
    const c = load({ getFavoriteTier: () => tier, cycleFavorite: () => { tier = (tier + 1) % 3; } });
    c.starAs('9001', to);
    assert.strictEqual(tier, to, from + ' to ' + to);
  }
});

test('add to the bid: the same line as the Filters screen makes, at the end, once', () => {
  const first = { type: 'pairing-length', mode: 'avoid', params: { value: 1 } };
  let applied = 0;
  const c = load({ appState: { occurrenceFilters: [first] }, applyFilters: () => { applied++; } });
  assert.strictEqual(c.addToBid('9001', 'award'), true);
  assert.strictEqual(c.addToBid('9001', 'award'), false);
  assert.strictEqual(c.addToBid('9001', 'avoid'), true);
  assert.deepStrictEqual(plain(c.appState.occurrenceFilters), [first, { type: 'pairing-number', mode: 'award', params: { numbers: ['9001'] } }, { type: 'pairing-number', mode: 'avoid', params: { numbers: ['9001'] } }]);
  assert.strictEqual(applied, 2);
  assert.match(html, /commit\(\{ type: 'pairing-number', mode: modeVal\('fb-mode'\), params: \{ numbers: nums \} \}\)/);
});
