'use strict';

// "DH LIMO … GND": by car to another airport. Shown, but no flight segment and no block. PBS counts it in Duty Legs and Total Legs.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip } = require('./trips_page.js');

const c = load();
const LIMO = 'DH  LIMO  BOS  1330  BED  1430  .00  GND';
const LINES = ['A  9001  ATL  1000  BOS  1230  2.30  739  2', LIMO, '9002  BED  1600  ATL  1900  3.00  739  10.00/12.00  10.00/11.30  2', '5.30/  9.00  .00CRD  5.30TL'];

test('kept as a ground deadhead, however the two words are spaced; flight and aircraft of the others stay theirs', () => {
  for (const l of [LIMO, LIMO.replace('DH  LIMO', 'DH LIMO')]) {
    const [p] = c.trips(trip([LINES[0], l, '9002  BED  1600  ATL  1900  3.00  10.00/12.00  10.00/11.30  2', LINES[3]], { checkIn: '9.00', tafb: '10.30' }));
    assert.deepStrictEqual(p.tripDays[0].legs.map((x) => [x.flightNum, x.depCity, x.arrCity, x.isDH, x.isGround, x.aircraft, x.crew]),
      [['9001', 'ATL', 'BOS', false, false, '739', 2], ['LIMO', 'BOS', 'BED', true, true, 'GND', null], ['9002', 'BED', 'ATL', false, false, '739', 2]]);
  }
});

test('a leg for Duty Legs and Total Legs, but no landing, no deadhead flight, no red-eye', () => {
  const [p] = c.trips(trip(LINES, { checkIn: '9.00', tafb: '10.30' }));
  assert.deepStrictEqual([c.pairingMaxDutyLegs(p), c.pairingTotalLegs(p), p.containsDH, p.containsRedeye, p.redeyeUnknown], [3, 3, false, false, 0]);
  const legs = (subtype, op, value) => c.pairingFilterMatch(p, { type: 'legs', subtype, params: { op, value } });
  assert.deepStrictEqual([legs('duty-legs', 'gt', 2), legs('duty-legs', 'lt', 3), legs('total-legs', 'exact', 3), legs('total-legs', 'exact', 2)], [true, false, true, false]);
  assert.strictEqual(c.pairingFilterMatch(p, { type: 'landings-in', params: { stations: ['BED'] } }), false);
  const [first] = c.trips(trip(['A  ' + LIMO, ...LINES.slice(2)], { checkIn: '12.30', tafb: '7.00' }));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.deadheadEnds(first))), { front: false, back: false });
});

test('shown in the trip text without a block; the strip gives it its time but no dot', () => {
  const [p] = c.trips(trip(LINES, { checkIn: '9.00', tafb: '10.30' }));
  assert.match(c.formatPairingDisplay(p), /\n {2}DH {2}LIMO {4}BOS 1330 {3}BED 1430 {9,}GND/);
  const f = c.tripFace(p, ['2026-12-01'], null, null);
  assert.deepStrictEqual([f.duties[0].legs.length, f.duties[0].end], [2, 19.5]);
});

test('a car to the hotel at the end: the day still shows its limits, and the hotel city fits', () => {
  const [p] = c.trips(trip(['A  9001  ATL  1000  BOS  1230  2.30  739  3.30/12.00  3.30/11.30  2', LIMO, 'BED  20.00/HOTEL  NAME  2.30/  9.00  .00CRD  2.30TL',
    'B  9002  BED  1200  ATL  1500  3.00  739  4.00/12.00  4.00/11.30  2', '3.00/  9.00  .00CRD  3.00TL'], { checkIn: '9.00', tafb: '30.30' }));
  assert.deepStrictEqual([p.tripDays.length, p.flags], [2, []]);
  assert.match(c.formatPairingDisplay(p), /9001 .*3\.30\/12\.00/);
});
