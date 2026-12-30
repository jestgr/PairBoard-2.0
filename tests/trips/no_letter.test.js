'use strict';

// A duty after a hotel can be printed without a day letter: it is a day of its own, and the hotel before it a layover.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip } = require('./trips_page.js');

const c = load();
const OUT = 'A  9001  ATL  1100  SEA  1330  5.30  739  6.30/12.00  6.30/11.30  2';
const HOTEL = 'SEA  11.14/HOTEL  NAME  5.30/  9.00  .00CRD  5.30TL';
const HOME = ['DH  9002  SEA  0214  ATL  0944  4.30  739  0.00/  0.00  5.30/13.00', '4.30DHD', '.00/  0.00  .00CRD  4.30TL'];
const short = trip([OUT, HOTEL, ...HOME], { tafb: '24.14' });

test('the hotel ends the duty; the deadhead home is a new day without a letter', () => {
  const [p] = c.trips(short);
  assert.deepStrictEqual(p.tripDays.map((d) => [d.letter, d.name, d.offset, d.legs.length, d.layoverCity]), [['A', 'A', 0, 1, 'SEA'], [null, 'B', 1, 1, null]]);
  assert.deepStrictEqual(p.layoverStations, ['SEA']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.pairingLayovers(p))), [{ city: 'SEA', durationMins: 674, dayIdx: 0 }]);
  assert.deepStrictEqual([p.flags, p.days, p.tripDays[0].arrLayoverMismatch], [[], 2, undefined]);
  const text = c.formatPairingDisplay(p);
  assert.ok(!/mismatch|null|undefined/.test(text), text);
  assert.match(text, /\n {2}DH {2}9002/);
});

test('the layover and short-rest filters see it, the strip has two duties', () => {
  const [p] = c.trips(short);
  assert.strictEqual(c.pairingFilterMatch(p, { type: 'layover', subtype: 'duration', params: { op: 'lt', val: 12 } }), true);
  const f = c.tripFace(p, ['2026-12-01'], null, null);
  assert.deepStrictEqual([f.duties.length, f.layovers.length, f.layovers[0].city, f.layovers[0].short], [2, 1, 'SEA', true]);
  assert.match(c.faceDutyTip(f, 1), /^Day B · /);
});

test('the date follows from the rest: over a day off, and before a day with a letter', () => {
  const [p] = c.trips(trip([OUT, 'SEA  35.00/HOTEL  NAME  5.30/  9.00  .00CRD  5.30TL',
    '9002  SEA  0200  LAX  0445  2.45  739  3.45/10.00  3.45/  9.30  2', 'LAX  20.00/HOTEL  NAME  2.45/  9.00  .00CRD  2.45TL',
    'D  9003  LAX  0215  ATL  0915  4.00  739  5.00/10.00  5.00/  9.30  2', '4.00/  9.00  .00CRD  4.00TL'], { tafb: '71.45' }));
  assert.deepStrictEqual(p.tripDays.map((d) => [d.letter, d.offset, d.layoverCity]), [['A', 0, 'SEA'], [null, 2, 'LAX'], ['D', 3, null]]);
  const days = c.RC.fromPackage(p, '2026-12-01').days;
  assert.deepStrictEqual(Array.from(days, (d) => d.date), ['2026-12-01', '2026-12-03', '2026-12-04']);
});

test('over the date line the local date jumps', () => {
  const [p] = c.trips(trip(['A  9001  LAX  2300  SYD  0900  15.00  359  16.00/18.00  16.00/17.30  4', 'SYD  26.30/HOTEL  NAME  15.00/  9.00  .00CRD  15.00TL',
    '9002  SYD  1300  LAX  0730  13.30  359  14.30/18.00  14.30/17.30  4', '13.30/  9.00  .00CRD  13.30TL'], { checkIn: '21.30', tafb: '57.30' }));
  assert.strictEqual(p.tripDays[1].offset, 3);
});

test('"AT PILOT REQUEST" is a long sit inside the duty, not a layover', () => {
  const one = ['A  9001  ATL  0800  BNA  0800  1.00  739  2', 'BNA  6.00/AT  PILOT  REQUEST', '9002  BNA  1400  ATL  1600  1.00  739  9.00/12.00  9.00/11.30  2', '2.00/  9.00  .00CRD  2.00TL'];
  for (const lines of [one, [one[0], '6.00  AT  PILOT  REQUEST', one[2], one[3]], ['A  9001  ATL  0800  BNA  0800  1.00  6.00  AT  PILOT  REQUEST  739  2', one[2], one[3]]]) {
    const [p] = c.trips(trip(lines, { checkIn: '7.00', tafb: '9.30' }));
    assert.deepStrictEqual(p.tripDays.map((d) => [d.letter, d.legs.length, d.layoverCity]), [['A', 2, null]], lines[1]);
    assert.deepStrictEqual([p.layoverStations, p.hasLayover, p.tripDays[0].legs[0].turn, p.tripDays[0].legs[0].crew], [[], false, '6.00', 2], lines[1]);
  }
});
