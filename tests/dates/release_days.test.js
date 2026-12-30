'use strict';

// A trip's days run from check-in to release (check-in + TAFB): PBS counts a day the trip touches, also the half hour
// after midnight, and a release at 00:00 sharp. Made-up trips.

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
  assert.deepStrictEqual(left({ type: 'carry-out', mode: 'avoid', params: {} }, trip('10.00', '38:00', '2330', 2, { effectiveStart: 'DEC 30' })), []);
  const c = load({ ...DEC, preAwards: new Map([['2026-12-03', 'VACATION']]), favorites: new Map([['9001', 1]]) }), p = saved(c, LATE());
  assert.strictEqual(c.checkPairingPreAwardConflict(p).hasConflict, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.favConflictsOnDate('2026-12-03'))), [{ pNum: '9001', startDk: '2026-12-01' }]);
  assert.deepStrictEqual([p.creditHours, p.payTL], [10.5, 11]);
  const sharp = saved(c, trip('10.00', '38:00', '2330', 2));
  assert.strictEqual(c.checkPairingPreAwardConflict(sharp).hasConflict, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.favConflictsOnDate('2026-12-03'))), [{ pNum: '9001', startDk: '2026-12-01' }]);
  const m = (value) => c.pairingFilterMatch(sharp, { type: 'pairing-length', subtype: 'exact', params: { value } });
  assert.deepStrictEqual([m(2), m(3)], [false, true]);
});

test('every package gets its lengths on import and on loading', () => {
  assert.match(html, /appState\.pairings = appState\.pairings\.map\(function\(p\) \{ return rereadTrip\(p, range\); \}\)/);
  assert.match(html, /parsed\.pairings\.forEach\(p => PB\.pairings\.settleTrip\(p, /);
  assert.match(html, /function settleTrip\(p, range\) \{\s*p\.days = tripLength\(p\);/);
});
