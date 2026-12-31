'use strict';

// Red-eye by the PBS meaning: eastbound, two pilots or a deadhead, in the night there or over 02:00 in base time.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip, html } = require('./trips_page.js');

const c = load();
const leg = (depCity, depTime, arrCity, arrTime, block, more) => Object.assign({ depCity, depTime, arrCity, arrTime, block, isDH: false, crew: 2 }, more);
const is = (l, base) => c.legIsRedeye(l, base || 'ATL', '2026-12-08');

test('eastbound with two pilots through the night', () => {
  assert.strictEqual(is(leg('LAX', '2230', 'ATL', '0545', '4.15')), true);
  assert.strictEqual(is(leg('LAS', '0030', 'ATL', '0720', '3.50')), true, 'leaving after midnight');
  assert.strictEqual(is(leg('SEA', '0340', 'ATL', '1110', '4.30')), true, 'leaving at 03:40');
  assert.strictEqual(is(leg('SEA', '0400', 'ATL', '1130', '4.30')), false, 'leaving at 04:00');
});

test('three or four pilots: not a red-eye; a deadhead is one whatever the figure', () => {
  for (const crew of [3, 4]) assert.strictEqual(is(leg('ATL', '1800', 'LHR', '0730', '8.30', { crew })), false);
  for (const crew of [null, 2, 4]) assert.strictEqual(is(leg('LAX', '2230', 'ATL', '0545', '4.15', { isDH: true, crew })), true);
});

test('a deadhead on a flight with block over 8:00, which carries three or more pilots: not a red-eye', () => {
  const dh = (block, arr) => is(leg('LAX', '2100', 'LHR', arr, block, { isDH: true, crew: null }));
  assert.deepStrictEqual([dh('7.59', '1259'), dh('8.00', '1300'), dh('8.01', '1301'), dh('10.10', '1510')], [true, true, false, false]);
});

test('westbound or not east at all: never', () => {
  assert.strictEqual(is(leg('BOS', '2330', 'ATL', '0230', '3.00')), false);
  assert.strictEqual(is(leg('ATL', '0100', 'ATL', '0400', '3.00')), false);
  assert.strictEqual(is(leg('LAX', '2300', 'SYD', '0900', '15.00', { isDH: true })), false, 'over the date line to the west');
});

test('east over the date line is the short way round', () => {
  assert.strictEqual(is(leg('HND', '2330', 'HNL', '1130', '7.00')), true);
  assert.strictEqual(is(leg('HND', '1000', 'HNL', '2200', '7.00', { isDH: true }), 'HNL'), false, 'by day there and at base');
});

test('the edges: 02:00 counts, 03:59 counts', () => {
  assert.strictEqual(is(leg('DTW', '2330', 'BOS', '0159', '2.29')), false);
  assert.strictEqual(is(leg('DTW', '2330', 'BOS', '0200', '2.30')), true);
  assert.strictEqual(is(leg('DTW', '0359', 'BOS', '0600', '2.01')), true);
});

test('over 02:00 in base time only', () => {
  // 22:30–01:30 where it flies, 01:30–03:30 at an Atlanta base
  assert.strictEqual(is(leg('SEA', '2230', 'SLC', '0130', '2.00')), true);
  assert.strictEqual(is(leg('SEA', '2230', 'SLC', '0130', '2.00'), 'SEA'), false);
  // leaves at 02:30 base time: not before 02:00
  assert.strictEqual(is(leg('SEA', '2330', 'BOI', '0155', '1.25')), false);
});

test('no guess: unknown airport or no crew figure, unless the rest already rules it out', () => {
  assert.strictEqual(is(leg('LAX', '2230', 'QQQ', '0545', '4.15')), null);
  assert.strictEqual(is(leg('LAX', '2230', 'ATL', '0545', '4.15', { crew: null })), null);
  assert.strictEqual(is(leg('LAX', '0900', 'ATL', '1615', '4.15', { crew: null })), false);
  assert.strictEqual(is(leg('ATL', '2230', 'LAX', '0040', '5.10', { crew: null })), false);
  assert.strictEqual(is(leg('ATL', '2230', 'QQQ', '0540', '4.10', { crew: 4 })), false);
});

const two = (last) => trip(['A  9001  ATL  1100  LAX  1300  5.00  739  6.00/12.00  6.00/11.30  2', 'LAX  33.00/HOTEL  NAME  5.00/  9.00  .00CRD  5.00TL',
  'B  ' + last, '4.15/  9.00  .00CRD  4.15TL'], { tafb: '66.45' });

test('the crew figure is read from the end of the leg line; trip, leg and count follow', () => {
  const [a] = c.trips(two('9002  LAX  2230  ATL  0545  4.15  739  5.15/10.00  5.15/  9.30  2'));
  assert.deepStrictEqual([a.tripDays[0].legs[0].crew, a.tripDays[1].legs[0].crew, a.tripDays[1].legs[0].isRedeye, a.containsRedeye, a.redeyeUnknown], [2, 2, true, true, 0]);
  const [b] = c.trips(two('9002  LAX  2230  ATL  0545  4.15  339  5.15/10.00  5.15/  9.30  4*'));
  assert.deepStrictEqual([b.tripDays[1].legs[0].crew, b.containsRedeye, b.redeyeUnknown], [4, false, 0]);
  const [d] = c.trips(two('DH  9002  LAX  2230  ATL  0545  4.15  739  0.00/  0.00  5.15/13.00'));
  assert.deepStrictEqual([d.tripDays[1].legs[0].crew, d.containsRedeye], [null, true]);
  const [e] = c.trips(two('9002  LAX  2230  ATL  0545  4.15  739  5.15/10.00  5.15/  9.30'));
  assert.deepStrictEqual([e.containsRedeye, e.redeyeUnknown], [false, 1]);
});

test('a saved trip is read again from its own text; one without text stays as saved', () => {
  const [now] = c.trips(two('9002  LAX  2230  ATL  0545  4.15  339  5.15/10.00  5.15/  9.30  4'));
  const old = JSON.parse(JSON.stringify(now));
  old.containsRedeye = true; old.days = 9;
  old.tripDays.forEach((d) => d.legs.forEach((l) => { delete l.crew; l.isRedeye = true; }));
  const again = JSON.parse(JSON.stringify(c.rereadTrip(old, c.range)));
  assert.deepStrictEqual(again, now);
  assert.strictEqual(c.rereadTrip(Object.assign({}, old, { rawBlock: undefined }), c.range).tripDays.length, 2);
});

test('red-eye deadhead: the day bar is red and the text says so, the leg stays a deadhead', () => {
  const [p] = c.trips(two('DH  9002  LAX  2230  ATL  0545  4.15  739  0.00/  0.00  5.15/13.00'));
  const f = c.tripFace(p, ['2026-12-01'], null, null);
  assert.deepStrictEqual([f.duties[0].redeye, f.duties[1].redeye, f.duties[1].legs[0]], [false, true, 'dh']);
  assert.match(c.faceDutyTip(f, 1), /1 leg \(1 deadhead\) · red-eye/);
  assert.match(c.formatPairingDisplay(p), /RDEYE_ONATL 0545RDEYE_OFF/);
});

test('one place decides: nothing else sets the mark', () => {
  assert.strictEqual((html.match(/\.isRedeye\s*=[^=]/g) || []).length, 1);
  assert.strictEqual((html.match(/containsRedeye = true/g) || []).length, 1);
});
