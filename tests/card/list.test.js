'use strict';

// The list in Pairings: what each line takes away (the count sheet), and the sorts by seniority.

const test = require('node:test');
const assert = require('node:assert');
const { between } = require('../mybid/mybid_page.js');

const CODE = between('// ── THE PAIRINGS LIST: what', '// ── end of THE PAIRINGS LIST ──');
// Made-up lines: { takes: [numbers], days: { number: [dates it takes] } }; trips { number, dates, _awardLine }
function page(o) {
  const c = Object.assign({ search: '', favorites: null, rank: 50, ready: true }, o), started = [];
  const env = {
    appState: { pairings: c.trips, filteredPairings: c.trips, occurrenceFilters: c.lines || [], excludedOccurrences: new Map(Object.entries(c.out || {}).map(([k, v]) => [k, new Set(v)])), preAwards: new Map() },
    window: {}, document: { getElementById: (id) => (id === 'pb-search-input' ? { value: c.search } : null) }, escapeHtml: String,
    computeOccurrences: (p) => p.dates, pairingFilterKeeps: (p, f) => !(f.takes || []).includes(p.number), occurrenceFilterContext: () => ({}),
    occurrenceFilterStep: (f, days, p) => ((f.days || {})[p.number] || []).forEach((d) => days.delete(d)),
    _paFilterActive: false, _favFilterActive: !!c.favorites, isFavorite: (n) => c.favorites.includes(n), searchKeeps: (p, q) => p.number.includes(q.trim()),
    PB: { bidWords: { line: (f) => ({ parts: [{ text: f.text || 'x' }] }), after: (t) => t }, bidLineName: (f) => f.text, simPage: { rank: () => c.rank }, simDraws: { ready: () => c.ready, start: (f) => started.push(f) }, sim: { placeOf: () => 0.5, category: () => ({}) } },
    simCategory: () => '', simCrew: () => ({ score: c.trips.map((p) => p.want) }), simDepartures: (x, p) => [c.trips.indexOf(p)], simChance: (p) => (p.goes ? { share: p.share, goes: p.goes } : null), applyFilters() {},
  };
  return Object.assign(new Function(...Object.keys(env), CODE + '\nreturn { countSteps, senioritySort };')(...Object.values(env)), { started });
}
const T = (number, dates, more) => Object.assign({ number, dates: dates || ['d1', 'd2'] }, more);

test('each step takes its own trips, top to bottom; a trip goes with its last date', () => {
  const trips = [T('1'), T('2'), T('3'), T('4'), T('5', [])];
  const lines = [{ mode: 'avoid', text: 'red-eye', takes: ['1'] }, { mode: 'avoid', type: 'prefer-off', text: 'Dec 5 off', days: { 1: ['d1'], 2: ['d1'], 3: ['d1', 'd2'] } }, { mode: 'award', text: '3-day trips' }];
  trips[3]._awardLine = 3;
  const rows = page({ trips, lines, out: { 2: ['d2'] } }).countSteps();
  assert.deepStrictEqual(rows.map((r) => [r.n, r.text, r.gone, r.left]), [
    [0, 'No departure in this bid period', 1, 4], [1, 'No red-eye', 1, 3], [2, 'Dec 5 off', 1, 2], [3, '3-day trips', 0, 2], [0, 'Dates you left out', 1, 1]]);
  assert.strictEqual(rows[2].dates, 1);
  assert.strictEqual(rows[3].first, 1);
});

test('favorites and the search count too; without lines a trip without a date stays', () => {
  const rows = page({ trips: [T('11'), T('12'), T('21', [])], favorites: ['11', '21'], search: '2' }).countSteps();
  assert.deepStrictEqual(rows.map((r) => [r.text, r.gone, r.left]), [['Favorites only', 1, 2], ['Search “2”', 1, 1]]);
});

const S = (number, share, median, want) => T(number, null, { share, want, goes: [0, median, median, 1] });
const sorted = (kind, trips, more) => { const f = page(Object.assign({ trips }, more)).senioritySort(kind, trips); return f && trips.slice().sort(f).map((p) => p.number).join(' '); };
const trips = [S('a', 0.9, 0.9, 1), S('b', 0.6, 0.55, 5), S('c', 0.4, 0.45, 9), S('d', 0.1, 0.1, 9), S('e', 0.9, 0.9, 3), T('none')];

test('easiest: chance; best I can get: 50 % or more by what the category wants, the rest by chance', () => {
  assert.strictEqual(sorted('easy', trips), 'e a b c d none');
  assert.strictEqual(sorted('best', trips), 'b e a c d none');
});

test('around my number: the median place closest to mine, on either side; equal: most wanted', () => {
  assert.strictEqual(sorted('mine', [S('a', 1, 0.9, 1), S('b', 1, 0.625, 1), S('c', 0, 0.375, 2), S('d', 0, 0.1, 1)]), 'c b a d');
});

test('no seniority or another sort: nothing; draws not ready: later, by itself', () => {
  assert.strictEqual(sorted('easy', trips, { rank: null }), null);
  assert.strictEqual(sorted('pay-desc', trips), null);
  const p = page({ trips, ready: false });
  assert.strictEqual(p.senioritySort('easy', trips), null);
  assert.strictEqual(p.started.length, 1);
});
