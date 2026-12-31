'use strict';

// A layover is on a date when one of its nights is: from the date of the release (landing + 30 minutes) to the day before the
// next departure, local time there. All layover date and weekday filters ask layoverOn(). All trips here are made up; day 0 = 1 Dec 2026, a Tuesday.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip } = require('./trips_page.js');

const c = load();
// one layover: the legs before it, its hotel line, the legs after it
const stay = (out, hotel, home, more) => c.trips(trip([].concat(out, hotel + '/HOTEL  NAME  5.00/  9.00  .00CRD  5.00TL', home, '5.00/  9.00  .00CRD  5.00TL'), more))[0];
const nights = (p) => p.tripDays.filter((d) => d.nights).map((d) => d.nights);
const day = (n) => '2026-12-' + String(n).padStart(2, '0');
// Is the departure of 1 Dec left after this filter?
const left = (p, f) => {
  const s = new Set([day(1)]);
  c.applyOneOccurrenceFilter(Object.assign({ mode: 'avoid' }, f), s, p, { tripLen: p.days, bpEnd: c.range.end });
  return s.size === 1;
};
const range = (a, b) => ({ type: 'layover-range', params: { start: day(a), end: day(b || a) } });
const dow = (...dows) => ({ type: 'layover-dow', params: { dows } });
const gone = (p) => [1, 2, 3, 4, 5, 6].filter((n) => !left(p, range(n)));

const ocean = stay('A  9001  ATL  2050  LHR  0800  6.10  764  7.40/12.00  7.40/11.30  3', 'LHR  25.00', 'C  9002  LHR  1100  ATL  1530  9.30  764  10.30/12.00  10.30/11.30  3', { checkIn: '19.20', tafb: '68.40' });
const long = stay(['A  9001  ATL  1000  BNA  1000  1.00  739  2.00/10.00  2.00/  9.30  2', 'BNA  50.00/HOTEL  NAME  1.00/  9.00  .00CRD  1.00TL', 'C  9003  BNA  1300  SEA  1400  3.00  739  4.00/10.00  4.00/  9.30  2'],
  'SEA  50.00', 'E  9002  SEA  1700  ATL  2300  4.00  739  5.00/10.00  5.00/  9.30  2', { checkIn: '9.00', tafb: '110.30' });

test('leaves the 1st 20:50, lands the 2nd 08:00, leaves the 3rd: night 2 only', () => {
  assert.deepStrictEqual([nights(ocean), gone(ocean)], [[[1, 1]], [2]]);
});

test('lands the 3rd 14:00, rest 50:00, leaves the 5th 17:00: nights 3 and 4', () => {
  assert.deepStrictEqual(nights(long), [[0, 1], [2, 3]]);
  assert.deepStrictEqual(gone(long), [1, 2, 3, 4]);
  assert.strictEqual(left(long, range(4)), false);
  assert.strictEqual(left(long, range(5)), true);
});

test('a range fits when any night is in it; weekdays the same way', () => {
  assert.deepStrictEqual([left(ocean, range(1, 2)), left(ocean, range(2, 6)), left(ocean, range(3, 6))], [false, false, true]);
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6].filter((d) => !left(ocean, dow(d))), [3]);             // 2 Dec: Wednesday
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6].filter((d) => !left(long, dow(d))), [2, 3, 4, 5]);
});

test('stacked: only when the other If fits too; Award finds the same departures', () => {
  const both = (city) => ({ type: 'layovers-in', mode: 'award', params: { cities: [city] }, and: [range(2)] });
  c.appState.bidPeriodStart = '2026-12-01'; c.appState.bidPeriodEnd = '2026-12-30';
  const hit = (city) => c.pairingMatchesAwardFilter(ocean, both(city), new Set([day(1)]));
  assert.deepStrictEqual([hit('LHR'), hit('CDG')], [true, false]);
  assert.strictEqual(c.pairingMatchesAwardFilter(ocean, both('LHR'), new Set([day(2)])), false);
});

test('over the date line: west a date is skipped, east the landing is on the same date', () => {
  const p = c.trips(trip(['A  9001  LAX  2300  SYD  0900  15.00  359  16.00/18.00  16.00/17.30  4', 'SYD  26.30/HOTEL  NAME  15.00/  9.00  .00CRD  15.00TL',
    'D  9002  SYD  1300  LAX  0730  13.30  359  14.30/18.00  14.30/17.30  4', 'LAX  25.00/HOTEL  NAME  13.30/  9.00  .00CRD  13.30TL',
    'E  9003  LAX  0930  SFO  1100  1.30  739  2.30/10.00  2.30/  9.30  2', '1.30/  9.00  .00CRD  1.30TL'], { checkIn: '21.30', tafb: '84.00' }))[0];
  assert.deepStrictEqual(nights(p), [[2, 2], [3, 3]]);
});

test('after a duty that ends past midnight: the date it lands, not the date it starts', () => {
  const home = 'C  9004  BNA  1200  ATL  1400  1.00  739  2.00/10.00  2.00/  9.30  2';
  const letters = stay(['A  9001  ATL  2000  MCO  2130  1.30  739  2', 'B  9003  MCO  0100  BNA  0150  1.50  739  6.50/10.00  6.50/  9.30  2'], 'BNA  32.40', home, { checkIn: '19.00', tafb: '43.30' });
  const one = stay('A  9001  MCO  2330  BNA  0020  1.50  739  2.50/10.00  2.50/  9.30  2', 'BNA  34.10', home, { checkIn: '22.30', tafb: '40.00' });
  assert.deepStrictEqual([nights(letters), nights(one)], [[[1, 1]], [[1, 1]]]);
});

test('the nights count from the release: landing before midnight, released after it', () => {
  const at = (arr, block, rest) => nights(stay('A  9001  MCO  2130  BNA  ' + arr + '  ' + block + '  739  4.00/10.00  4.00/  9.30  2', 'BNA  ' + rest,
    'C  9002  BNA  1300  ATL  1500  1.00  739  2.00/10.00  2.00/  9.30  2', { checkIn: '20.30', tafb: '43.00' }))[0];
  assert.deepStrictEqual(at('2300', '2.30', '35.30'), [0, 1]);
  assert.deepStrictEqual(at('2330', '3.00', '35.00'), [0, 1], 'released at 00:00 sharp: still the evening before');
  assert.deepStrictEqual(at('2346', '3.16', '34.44'), [1, 1], 'released after midnight');
  assert.deepStrictEqual(at('0010', '3.40', '34.20'), [1, 1]);
});

test('landing and next departure on one date: that date', () => {
  const p = stay('A  9001  MCO  2330  BNA  0020  1.50  739  2.50/10.00  2.50/  9.30  2', 'BNA  11.10', 'B  9002  BNA  1300  ATL  1500  1.00  739  2.00/10.00  2.00/  9.30  2', { checkIn: '22.30', tafb: '17.00' });
  assert.deepStrictEqual([nights(p), gone(p)], [[[1, 1]], [2]]);
});

test('a next duty without a letter, and a hotel line without a time', () => {
  const p = stay('A  9001  ATL  1100  SEA  1330  5.30  739  6.30/12.00  6.30/11.30  2', 'SEA  35.00', '9002  SEA  0200  ATL  0930  4.30  739  5.30/12.00  5.30/11.30  2', { tafb: '48.00' });
  assert.deepStrictEqual(nights(p), [[0, 1]]);
  const d = Object.assign({}, long.tripDays[1], { restTime: null });
  assert.deepStrictEqual(Array.from(c.layoverNights(d, long.tripDays[2], day(1))), [2, 3]);
});
