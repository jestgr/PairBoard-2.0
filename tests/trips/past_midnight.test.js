'use strict';

// A duty past midnight prints two day letters, but no hotel, no totals and no limit in between: it is one duty.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip } = require('./trips_page.js');

const c = load();
const LINES = ['A  9001  ATL  2000  MCO  2130  1.30  1.10  739  2', '9002  MCO  2240  ATL  0015  1.35  739  2',
  'B  9003  ATL  0130  BNA  0135  1.05  739  6.35/10.00  6.35/  9.30  2', 'BNA  20.00/HOTEL  NAME  4.10/  9.00  .00CRD  4.10TL',
  'C  9004  BNA  0005  ATL  0205  1.00  739  2.00/10.00  2.00/  9.30  2', '1.00/  9.00  .00CRD  1.00TL'];
const p = c.trips(trip(LINES, { checkIn: '19.00', tafb: '31.35' }))[0];

test('one duty with both letters: three legs, the limit at its end, the sit over midnight', () => {
  assert.deepStrictEqual(p.tripDays.map((d) => [d.letter, d.name, d.offset, d.legs.length, d.layoverCity]), [['A', 'A–B', 0, 3, 'BNA'], ['C', 'C', 2, 1, null]]);
  assert.deepStrictEqual(p.tripDays[0].legs.map((l) => [l.dayLetter, l.turn, l.fdpMax]), [['A', '1.10', null], [null, '1.15', null], ['B', null, '6.35/9.30']]);
  assert.deepStrictEqual([c.pairingMaxDutyLegs(p), c.pairingTotalLegs(p), p.days], [3, 4, 3]);
});

test('the strip: one bar, no jump; its tip names both days', () => {
  const f = c.tripFace(p, ['2026-12-01'], null, null);
  assert.deepStrictEqual([f.duties.length, f.duties[0].legs.length, f.duties[0].start, f.duties[0].end], [2, 3, 19, 27 + 5 / 60]);
  assert.match(c.faceDutyTip(f, 0), /^Day A–B · .* 3 legs/);
});

test('the trip text keeps the letters where they are printed', () => {
  const rows = c.formatPairingDisplay(p).split('\n').filter((l) => /900\d {3,}[A-Z]{3} \d{4}/.test(l));
  assert.deepStrictEqual(rows.map((l) => l.slice(0, 4)), ['A   ', '    ', 'B   ', 'C   ']);
});

test('the layover is on the second day; the Rotation check still gets calendar days', () => {
  assert.deepStrictEqual(p.tripDays[0].nights, [1, 1]);
  const days = JSON.parse(JSON.stringify(c.RC.fromPackage(p, '2026-12-01').days));
  assert.deepStrictEqual(days.map((d) => [d.date, d.legs.length, d.layover && d.layover.city]), [['2026-12-01', 2, null], ['2026-12-02', 1, 'BNA'], ['2026-12-03', 1, null]]);
});

test('two duties stay two: a hotel, the totals or a limit ends the first', () => {
  const two = (first, between) => c.trips(trip([first, ...between, 'B  9002  MCO  0100  ATL  0230  1.30  739  2.30/10.00  2.30/  9.30  2', '1.30/  9.00  .00CRD  1.30TL'], { tafb: '9.00' }))[0].tripDays.length;
  const open = 'A  9001  ATL  2000  MCO  2130  1.30  739  2', ended = 'A  9001  ATL  2000  MCO  2130  1.30  739  2.30/10.00  2.30/  9.30  2';
  assert.strictEqual(two(open, []), 1);
  assert.strictEqual(two(ended, []), 2);
  assert.strictEqual(two(open, ['1.30/  9.00  .00CRD  1.30TL']), 2);
  assert.strictEqual(two(open, ['.00/  0.00  .00CRD  1.30TL']), 2);
  assert.strictEqual(two(open, ['MCO  10.00/HOTEL  NAME  1.30/  9.00  .00CRD  1.30TL']), 2);
});

test('a sit AT PILOT REQUEST over midnight: one duty', () => {
  const t = c.trips(trip(['A  9001  ATL  1800  MCO  1930  1.30  739  2', 'MCO  6.30/AT  PILOT  REQUEST', 'B  9002  MCO  0200  ATL  0330  1.30  739  10.30/12.00  10.30/11.30  2', '3.00/  9.00  .00CRD  3.00TL'], { checkIn: '17.00', tafb: '11.00' }))[0];
  assert.deepStrictEqual([t.tripDays.length, t.tripDays[0].legs[0].turn, t.layoverStations], [1, '6.30', []]);
});
