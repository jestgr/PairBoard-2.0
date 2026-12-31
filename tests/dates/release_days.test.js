'use strict';

// A trip's days run from check-in to release (check-in + TAFB): a day the trip touches counts, also the half hour after
// midnight. A release at 00:00 sharp is a new day on the calendar and for Prefer Off, but not in the bid conditions. Made-up trips.

const test = require('node:test');
const assert = require('node:assert');
const { html, load } = require('./dates_page.js');

const DEC = { bidPeriodStart: '2026-12-01', bidPeriodEnd: '2026-12-31', bidMonth: 'DEC' };
const hours = (hm) => +hm.split(':')[0] + +hm.split(':')[1] / 60;
// Lands 30 minutes before the release; `days`: as saved, by the day letters
const trip = (checkIn, tafb, arrTime, days, o) => ({ number: '9001', days, checkIn, tafbHours: hours(tafb), operatingDays: [], exceptDates: [], creditHours: 10.5, payTL: 11,
  layoverStations: ['CCC'], effectiveStart: 'DEC 1', effectiveOnly: true, tripDays: [{ legs: [], layoverCity: 'CCC' }, { legs: [{ depCity: 'CCC', depTime: '2200', arrCity: 'AAA', arrTime, isRedeye: false }] }], ...o });
const LATE = () => trip('10.00', '38:31', '0001', 2);           // 1 Dec 10:00 → 3 Dec 00:31

test('length: a release at 00:00 or later is one more day', () => {
  const c = load(DEC), len = (...a) => c.tripLength(trip(...a));
  assert.strictEqual(c.tripLength(LATE()), 3);
  assert.strictEqual(len('10.00', '38:00', '2330', 2), 3, 'released at 00:00');
  assert.strictEqual(len('10.00', '38:01', '2331', 2), 3);
  assert.strictEqual(len('10.00', '37:59', '2329', 2), 2, 'released at 23:59');
  assert.strictEqual(len('5.00', '10:00', '1430', 1), 1);
  assert.strictEqual(len('20.00', '4:00', '2330', 1), 2);
  assert.strictEqual(len('20.00', '10:15', '0545', 2), 2);      // a red-eye home: as before
  assert.strictEqual(len(null, '38:31', '0001', 2), 2, 'no check-in: as printed');
  assert.strictEqual(len('10.00', '0:00', '0001', 2), 2, 'no TAFB: as printed');
});

// as loading a package saved by an older version does
const saved = (c, p) => { p.days = c.tripLength(p); c.appState.pairings = [p]; return p; };
const left = (filter, p = LATE()) => { const c = load(DEC); c.appState.occurrenceFilters = [filter]; saved(c, p); return [...c.applyOccurrenceFilters(c.computeOccurrences(p), p)]; };
const off = (subtype, params) => ({ type: 'prefer-off', subtype, mode: 'avoid', params });

test('Prefer Off the release day takes the trip away: dates, weekdays, range', () => {
  assert.deepStrictEqual(left(off('dates', { dates: ['2026-12-03'] })), []);
  assert.deepStrictEqual(left(off('dates', { dates: ['2026-12-04'] })), ['2026-12-01']);
  assert.deepStrictEqual(left(off('dow', { dows: [4] })), []);                    // 3 Dec 2026 is a Thursday
  assert.deepStrictEqual(left(off('range', { start: '2026-12-03', end: '2026-12-05' })), []);
  assert.deepStrictEqual(left(off('dates', { dates: ['2026-12-03'] }), trip('10.00', '37:59', '2329', 2)), ['2026-12-01']);
  // released on the 3rd at 00:00 sharp
  assert.deepStrictEqual(left(off('dates', { dates: ['2026-12-03'] }), trip('10.00', '38:00', '2330', 2)), []);
  assert.deepStrictEqual(left(off('dates', { dates: ['2026-12-04'] }), trip('10.00', '38:00', '2330', 2)), ['2026-12-01']);
});

test('carry-out, pre-awards and the calendar count the release day', () => {
  const end = trip('10.00', '38:31', '0001', 2, { effectiveStart: 'DEC 30' });
  assert.deepStrictEqual(left({ type: 'carry-out', mode: 'avoid', params: {} }, end), []);
  assert.deepStrictEqual(left({ type: 'carry-out', mode: 'avoid', params: {} }, trip('10.00', '37:59', '2329', 2, { effectiveStart: 'DEC 30' })), ['2026-12-30']);
  assert.deepStrictEqual(left({ type: 'carry-out', mode: 'avoid', params: {} }, trip('10.00', '38:00', '2330', 2, { effectiveStart: 'DEC 30' })), ['2026-12-30'], '24:00 on the 31st is not out');
  assert.deepStrictEqual(left({ type: 'carry-out', mode: 'avoid', params: {} }, trip('10.00', '38:01', '2331', 2, { effectiveStart: 'DEC 30' })), []);
  const c = load({ ...DEC, preAwards: new Map([['2026-12-03', 'VACATION']]), favorites: new Map([['9001', 1]]) }), p = saved(c, LATE());
  assert.strictEqual(c.checkPairingPreAwardConflict(p).hasConflict, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.favConflictsOnDate('2026-12-03'))), [{ pNum: '9001', startDk: '2026-12-01' }]);
  assert.deepStrictEqual([p.creditHours, p.payTL], [10.5, 11]);
  const sharp = saved(c, trip('10.00', '38:00', '2330', 2));
  assert.strictEqual(c.checkPairingPreAwardConflict(sharp).hasConflict, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.favConflictsOnDate('2026-12-03'))), [{ pNum: '9001', startDk: '2026-12-01' }]);
  const m = (value) => c.pairingFilterMatch(sharp, { type: 'pairing-length', subtype: 'exact', params: { value } });
  assert.deepStrictEqual([m(2), m(3)], [true, false], 'Pairing Length');
});

test('bid conditions: 23:59 and 00:00 are the same length, 00:01 is one more day', () => {
  const c = load(DEC), at = (tafb, arr, o) => saved(c, trip('10.00', tafb, arr, 2, o));
  const three = [['37:59', '2329'], ['38:00', '2330'], ['38:01', '2331']];
  assert.deepStrictEqual(three.map((x) => { const p = at(...x); return [c.bidDays(p), p.days]; }), [[2, 2], [2, 3], [3, 3]]);
  assert.strictEqual(c.bidDays(saved(c, trip('20.00', '4:00', '2330', 1))), 1);
  assert.strictEqual(c.bidDays(saved(c, trip(null, '38:00', '2330', 2))), 2, 'no check-in: as printed');
  const avg = (type, subtype) => three.map((x) => c.pairingFilterMatch(at(...x, { creditHours: 12, blockHours: 12 }), { type, subtype, params: { op: 'min', min: 5 } }));
  assert.deepStrictEqual([avg('avg-credit', 'min'), avg('block-time', 'avg-daily')], [[true, true, false], [true, true, false]]);
  const out = (op, t) => three.map((x) => c.pairingFilterMatch(at(...x), { type: 'pairing', subtype: 'checkout-time', params: { op, mins: t } }));
  assert.deepStrictEqual([out('before', 1200), out('after', 1200)], [[false, false, true], [true, true, false]]);
});

test('daily averages are cut down to whole minutes, as PBS does', () => {
  const c = load(DEC), H = (h, m) => h + m / 60;
  const m = (type, subtype, total, params) => c.pairingFilterMatch(saved(c, trip('10.00', '60:00', '2130', 3, { creditHours: total, blockHours: total })), { type, subtype, params });
  for (const [type, subtype] of [['avg-credit', 'min'], ['block-time', 'avg-daily'], ['pairing', 'avg-daily-credit']]) {
    // 19:47 in 3 days = 6:35.67
    assert.strictEqual(m(type, subtype, H(19, 47), { op: 'min', min: H(6, 36) }), false, 'not > 006:35');
    assert.strictEqual(m(type, subtype, H(19, 47), { op: 'max', max: H(6, 35) }), true, '< 006:36');
    assert.strictEqual(m(type, subtype, H(19, 47), { op: 'range', min: H(6, 0), max: H(6, 35) }), true);
    assert.strictEqual(m(type, subtype, H(19, 48), { op: 'min', min: H(6, 36) }), true, '6:36 to the minute');
    // every total against every limit: whole minutes only, no luck with fractions
    for (let t = 900; t < 960; t++) for (let lim = 300; lim < 320; lim++) assert.strictEqual(m(type, subtype, t / 60, { op: 'min', min: lim / 60 }), Math.floor(t / 3) >= lim, t + ' ' + lim);
  }
  assert.strictEqual(m('block-time', 'total', H(19, 47), { op: 'min', min: H(19, 47) }), true, 'the total itself is not divided');
});

test('every package gets its lengths on import and on loading', () => {
  assert.match(html, /appState\.pairings = appState\.pairings\.map\(function\(p\) \{ return rereadTrip\(p, range\); \}\)/);
  assert.match(html, /parsed\.pairings\.forEach\(p => PB\.pairings\.settleTrip\(p, /);
  assert.match(html, /function settleTrip\(p, range\) \{\s*p\.days = tripLength\(p\);/);
});
