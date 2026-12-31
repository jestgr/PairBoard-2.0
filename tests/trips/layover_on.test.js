'use strict';

// Layover On: city, length and night are asked of ONE layover. Avoid takes the departures that fit, Award marks them.
// All trips here are made up; the bid period starts on 1 Dec 2026, a Tuesday.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip, plain } = require('./trips_page.js');

const c = load();
c.appState.bidPeriodStart = '2026-12-01'; c.appState.bidPeriodEnd = '2026-12-30';
const stay = (lines, more) => c.trips(trip(lines, more))[0];
const day = (n) => '2026-12-' + String(n).padStart(2, '0');

// leaves the 1st; BNA 26:00 (night 1), SEA 50:00 (nights 2 and 3)
const two = stay(['A  9001  ATL  1000  BNA  1000  1.00  739  2.00/10.00  2.00/  9.30  2', 'BNA  26.00/HOTEL  NAME  1.00/  9.00  .00CRD  1.00TL',
  'B  9003  BNA  1300  SEA  1400  3.00  739  4.00/10.00  4.00/  9.30  2', 'SEA  50.00/HOTEL  NAME  3.00/  9.00  .00CRD  3.00TL',
  'D  9002  SEA  1700  ATL  2300  4.00  739  5.00/10.00  5.00/  9.30  2', '4.00/  9.00  .00CRD  4.00TL'], { checkIn: '9.00', tafb: '86.30' });
// overnight: leaves the 1st 20:50, lands in LHR the 2nd, leaves the 3rd (night 2 only)
const ocean = stay(['A  9001  ATL  2050  LHR  0800  6.10  764  7.40/12.00  7.40/11.30  3', 'LHR  25.00/HOTEL  NAME  5.00/  9.00  .00CRD  5.00TL',
  'C  9002  LHR  1100  ATL  1530  9.30  764  10.30/12.00  10.30/11.30  3', '5.00/  9.00  .00CRD  5.00TL'], { checkIn: '19.20', tafb: '68.40' });

const F = (params, mode, and, type) => Object.assign({ type: type || 'layover-on', mode: mode || 'award', params }, and ? { and } : {});
const marked = (p, f, days) => plain(Array.from(c.awardDepartures(p, f, new Set(days || [day(1)]))));
const avoided = (p, f, days) => { const s = new Set(days || [day(1)]); c.occurrenceFilterStep(Object.assign({}, f, { mode: 'avoid' }), s, p, c.occurrenceFilterContext(p)); return (days || [day(1)]).filter((d) => !s.has(d)); };
// found, by Award and by Avoid alike
const found = (p, params) => { const a = marked(p, F(params)), b = avoided(p, F(params)); assert.deepStrictEqual(a, b); return a.length === 1; };

test('the made-up trips are what they should be', () => {
  assert.deepStrictEqual(two.tripDays.map((d) => d.nights), [[0, 0], [1, 2], null]);
  assert.deepStrictEqual(ocean.tripDays.map((d) => d.nights), [[1, 1], null]);
});

test('city and night on the same layover, not on two', () => {
  assert.strictEqual(found(two, { cities: ['BNA'], dates: [day(1)] }), true);
  assert.strictEqual(found(two, { cities: ['BNA'], dates: [day(2)] }), false);              // the 2nd is in SEA
  assert.strictEqual(found(two, { cities: ['SEA'], start: day(1), end: day(1) }), false);
  assert.strictEqual(found(two, { cities: ['sea', 'JFK'], start: day(1), end: day(2) }), true);
  assert.strictEqual(found(two, { cities: ['SEA'], dows: [2] }), false);                    // Tuesday is in BNA
  assert.strictEqual(found(two, { cities: ['SEA'], dows: [3] }), true);
});

test('length on the same layover too; exactly the length is not longer', () => {
  const long = (mins) => ({ op: 'gt', mins });
  assert.strictEqual(found(two, { length: long(1800), dates: [day(1)] }), false);
  assert.strictEqual(found(two, { length: long(1800), dates: [day(2)] }), true);
  assert.strictEqual(found(two, { cities: ['SEA'], length: long(1800), dates: [day(3)] }), true);
  assert.strictEqual(found(two, { cities: ['BNA'], length: long(1800) }), false);
  assert.strictEqual(found(two, { cities: ['BNA'], length: { op: 'lt', mins: 1800 } }), true);
  assert.deepStrictEqual([long(1560), long(1559), { op: 'lt', mins: 1560 }, { op: 'range', from: 1560, to: 1560 }].map((length) => found(two, { cities: ['BNA'], length })), [false, true, false, true]);
  // rest not printed: the length is not known, so it doesn't fit
  const p = JSON.parse(JSON.stringify(two)); p.tripDays[0].restTime = null;
  assert.strictEqual(found(p, { cities: ['BNA'], length: long(1) }), false);
});

test('two nights: either one is enough; the day of departure is none', () => {
  assert.deepStrictEqual([1, 2, 3, 4].map((n) => found(two, { cities: ['SEA'], dates: [day(n)] })), [false, true, true, false]);
});

test('landing the morning after: the night of the landing', () => {
  assert.deepStrictEqual([1, 2, 3].map((n) => found(ocean, { cities: ['LHR'], dates: [day(n)] })), [false, true, false]);
});

test('per departure: only the ones that fit are marked or avoided', () => {
  const all = [day(1), day(5), day(8), day(12)], f = F({ cities: ['SEA'], dates: [day(9), day(14)] });
  assert.deepStrictEqual(marked(two, f, all), [day(8), day(12)]);
  assert.deepStrictEqual(avoided(two, f, all), [day(8), day(12)]);
  const p = Object.assign({}, two);
  assert.strictEqual(c.awardRanks([p], [f], new Map([[p.number, new Set(all)]])), 1);
  assert.deepStrictEqual([p._awardLine, plain(p._awardDays)], [1, [day(8), day(12)]]);
  c.awardRanks([p], [f], new Map([[p.number, new Set([day(1)])]]));                          // the others are gone
  assert.deepStrictEqual([p._awardLine, p._awardDays], [0, null]);
});

test('Award with only a date or a weekday marks trips, also from an older bid', () => {
  for (const f of [F({ dates: [day(2)] }), F({ dows: [3] }), F({ dows: [3] }, 'award', null, 'layover-dow'), F({ start: day(2), end: day(2) }, 'award', null, 'layover-range')]) {
    assert.deepStrictEqual(marked(two, f, [day(1), day(5)]), [day(1)]);
    assert.strictEqual(c.pairingMatchesAwardFilter(two, f, new Set([day(1), day(5)])), true);
  }
});

test('a departure belongs to the first Award filter it fits', () => {
  c.appState.occurrenceFilters = [F({ dates: [day(2)] }), F({ dates: [day(2), day(9)] }), F({ value: 9 }, 'award', null, 'pairing-length')];
  const got = plain(c.occurrenceAwards(two, new Set([day(1), day(8), day(12)])));
  assert.deepStrictEqual(got.map((r) => [r.index, r.days]), [[0, [day(1)]], [1, [day(8)]]]);
  c.appState.occurrenceFilters = [];
});

test('two Ifs on a line stay "both true for the trip": two layovers may meet them', () => {
  const city = (and) => F({ cities: ['BNA'] }, 'award', and, 'layovers-in');
  assert.deepStrictEqual(marked(two, city([{ type: 'layover-on', params: { dates: [day(2)] } }])), [day(1)]);
  assert.deepStrictEqual(marked(two, city([{ type: 'layover-range', params: { start: day(2), end: day(2) } }])), [day(1)]);
  assert.deepStrictEqual(marked(two, city([{ type: 'layover-on', params: { dates: [day(6)] } }])), []);
});

test('older bids: a missing or unreadable date fits nothing; a filter that asks nothing fits nothing', () => {
  for (const f of [F({}, 'award', null, 'layover-range'), F({ start: 'x', end: day(3) }, 'award', null, 'layover-range'), F({}, 'award', null, 'layover-dow'), F({}), F({ dates: [] })]) {
    assert.deepStrictEqual([marked(two, f), avoided(two, f)], [[], []]);
  }
});
