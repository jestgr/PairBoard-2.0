'use strict';

// The loaded package and My Bid as PB.sim gets them (simTrips, simGroups, simTaken).

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { load, between, plain, trip, F } = require('../mybid/mybid_page.js');
const { sim } = require('./sim_page.js');

function page(more) {
  const c = load();
  Object.assign(c.appState, { favorites: new Map(), avoided: new Set(), excludedOccurrences: new Map(), preAwards: new Map() }, more);
  Object.assign(c, {
    occurrenceDateKeys: (k, n) => Array.from({ length: n }, (_, i) => c.dateToKey(c.occurrenceDate(k, i))),
    ensureAvoidedSet: () => c.appState.avoided, isAvoided: (n) => c.appState.avoided.has(n), getFavoriteTier: (n) => c.appState.favorites.get(n) || 0,
    faceDuties: (p) => p.duties || null, commuteEarlyFrom: (p) => (p.checkOutEarliest == null ? 120 : p.checkOutEarliest),
  });
  c.PB.pairings.commuteEarlyFrom = c.commuteEarlyFrom;
  c.PB.airportsAt = () => ({ JFK: [-73.8, 40.6], LAX: [-118.4, 33.9], LHR: [-0.5, 51.5], HNL: [-157.9, 21.3], GRU: [-46.5, -23.4], BOG: [-74.1, 4.7], HND: [139.8, 35.6], ICN: [126.4, 37.5] });
  c.PB.sim = sim;
  vm.runInContext(between('PB.dayRates = function(start) {', '/* PB.readTime: end */'), c);
  vm.runInContext(between('function faceMins(t) {', 'function faceHM('), c);
  vm.runInContext(between('function creditUntil(p, last) {', 'function tripFace('), c);
  vm.runInContext('// ' + between('// SIMULATE MY MONTH, THE INPUT', '// ── end of SIMULATE MY MONTH, THE INPUT ──'), c, { filename: 'index.html#sim-input' });
  return c;
}
const trips = [trip('1', 3, [4, 11], ['BOS', 'MIA']), trip('2', 2, [6], ['SAN']), trip('3', 1, [29, 30], [], { ci: 300 }), trip('4', 4, [30], ['BOS', 'BOS', 'BOS'], { co: 1290 })];
const kinds = (g) => plain(g.lines.map((l) => l.n + ' ' + l.kind));

test('the lines of My Bid keep their number; stars and avoided trips go above the first Award line', () => {
  const c = page({ avoided: new Set(['2']), favorites: new Map([['1', 1], ['3', 2]]) }), range = c.bidPeriodRange();
  const list = [F('avoid', 'prefer-off', 'dates', { dates: ['2027-01-05'] }), F('award', 'pairing-length', 'exact', { value: 3 }), F('avoid', 'carry-out', null, {})];
  const g = c.simGroups(list, { creditWindow: 'min', minBaseLayover: 1200 }, trips, range).groups[0];
  assert.deepStrictEqual(kinds(g), ['1 off', 'credit set', 'layover set', 'avoided avoid', 'star award', 'star award', '2 award', '3 avoid']);
  assert.deepStrictEqual([g.lines[2].value, [...g.lines[6].fits], [...g.lines[7].fits]], [1200, ['1|2027-01-04', '1|2027-01-11'], ['4|2027-01-30']]);
});

test('Commutable is a line for each end of the trip, as in PBS', () => {
  const c = page(), g = c.simGroups([F('avoid', 'commutable', null, { checkInAfter: 420, checkOutBefore: 1200 })], null, trips, c.bidPeriodRange()).groups[0];
  assert.deepStrictEqual(kinds(g), ['1 avoid', '1 avoid', '1 avoid']);
  assert.deepStrictEqual(plain(g.lines.map((l) => [...l.fits].map((x) => x[0]).join(''))), ['33', '4', '']);
});

test('Prefer Off weekdays: this bid period\'s dates before those a trip runs into, weekday by weekday', () => {
  const c = page(), o = c.simGroups([F('avoid', 'prefer-off', 'dow', { dows: [6, 0] })], null, trips, c.bidPeriodRange()).groups[0].lines[0].options;
  const by = {}; plain(o).forEach((x) => (by[x.rank] = by[x.rank] || []).push(x.label.slice(5)));
  assert.deepStrictEqual(by, { 0: ['01-02', '01-09', '01-16', '01-23', '01-30'], 2: ['01-03', '01-10', '01-17', '01-24', '01-31'] });
  const back = c.simGroups([F('avoid', 'prefer-off', 'range', { start: '2027-01-03', end: '2027-01-05', reverse: true })], null, trips, c.bidPeriodRange()).groups[0].lines[0].options;
  assert.deepStrictEqual(plain(back.map((x) => x.label)), ['2027-01-05', '2027-01-04', '2027-01-03']);
});

test('stop at minimum credit, and Clear Schedule before a Reserve Bid Group', () => {
  const c = page(), award = F('award', 'pairing-length', 'exact', { value: 3 });
  assert.deepStrictEqual(kinds(c.simGroups([award], { stoppers: true }, trips, c.bidPeriodRange()).groups[0]), ['1 award', 'stop avoid']);
  const g = c.simGroups([award], { groups: 'pairing-reserve', cssn: true }, trips, c.bidPeriodRange()).groups;
  assert.deepStrictEqual(plain(g.map((x) => [x.type, !!x.cssn])), [['pairing', true], ['reserve', false]]);
});

test('credit inside the bid period: the duties whose first flight leaves in it', () => {
  const c = page(), p = trip('9', 4, [30], [], { creditHours: 21, tripDays: [{ tl: '10.10', offset: 0, legs: [] }, { tl: '9.30', offset: 2, legs: [] }], duties: [{ start: 20 }, { start: 67.4 }] });
  assert.deepStrictEqual(['2027-01-30', '2027-01-29', '2027-01-28'].map((d) => c.simCredit(p, d, '2027-01-31')), [610, 1260, 1260]);
  // 22:45 on the west coast on the last day is 01:45 of the next one at base: it counts
  const west = trip('8', 3, [30], [], { creditHours: 15, tripDays: [{ tl: '5.00', offset: 0, legs: [] }, { tl: '4.30', offset: 1, legs: [] }, { tl: '5.30', offset: 2, legs: [] }], duties: [{ start: 8 }, { start: 48.75 }, { start: 60 }] });
  assert.strictEqual(c.simCredit(west, '2027-01-30', '2027-01-31'), 570);
});

test('ocean trips', () => {
  const c = page(), leg = (depCity, arrCity, block) => c.simOcean({ depCity, arrCity, block });
  assert.deepStrictEqual([leg('JFK', 'LHR', '6.40'), leg('LAX', 'HNL', '5.50'), leg('JFK', 'GRU', '9.30'), leg('LAX', 'HND', '11.30'), leg('JFK', 'LAX', '6.10'), leg('JFK', 'BOG', '5.40'), leg('HND', 'ICN', '2.30'), leg('XXX', 'JFK', '9.10')],
    [true, true, true, true, false, false, false, true]);
});

test('days already taken: whole days, and the credit vacation and training bring', () => {
  const c = page({ preAwards: new Map([['2027-01-04', 'VACATION'], ['2027-01-05', 'VACATION'], ['2027-01-10', 'TRAINING'], ['2027-01-20', 'OTHER'], ['2027-02-03', 'VACATION']]) });
  const t = plain(c.simTaken(c.bidPeriodRange()));
  assert.deepStrictEqual([t.taken.length, t.days, t.credit], [5, 4, 2 * 275 + 300]);
  assert.strictEqual(t.taken[0].end - t.taken[0].start, 1440);
});
