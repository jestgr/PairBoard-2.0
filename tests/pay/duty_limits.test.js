'use strict';

// A duty's last leg prints two limits, "6.56/10.00  6.56/  9.30"; the space must not turn 9.30 into a turn.
// Made-up trips only.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { load, grab, plain } = require('../rotation/rotation_page.js');

const trip = (first, last) => `#9002  TU  EFFECTIVE  DEC01  ONLY  CHECK-IN  AT  10.16
DAY  FLIGHT  T  DEPARTS  ARRIVES  C  BLK.  TURN  BLK/MAX  FDP/MAX  PWA  FDP/MAX
A  1901  JFK  1130  MIA  1432  3.02  ${first}  739  M  2
1902  MIA  1543  ATL  1737  1.54  739  ${last}  2
ATL  15.58/HOTEL  NAME  4.56/  9.00  .00CRD  4.56TL
B  1904  ATL  1420  JFK  1625  2.05  739  4.00/10.00  4.00/  9.30  2
2.05/  9.00  .00CRD  2.05TL
TOTAL  CREDIT  7.01TL  7.01BL  .00CR  9.00FDP  TAFB  30.00
TOTAL  PAY  7:01TL  .00SIT  .00EDP  .00HOL  .00CARVE`;

const c = load();
const days = (text) => plain(c.parsePairings(text, 'CA').pairings[0].tripDays);
const legs = (text) => days(text)[0].legs;

test('a split pair is one limit again, whichever pair and side of the slash the space is on', () => {
  for (const last of ['6.56/10.00  6.56/  9.30', '6.56/10.00  6.56/ 9.30', '6.56/  10.00  6.56/9.30', '6.56/ 10.00 6.56/ 9.30',
    '6.56  /10.00  6.56  /  9.30', '6.56/10.00  6.56/9.30']) {
    const leg = legs(trip('1.11', last))[1];
    assert.deepStrictEqual([leg.turn, leg.blkMax, leg.fdpMax, leg.aircraft], [null, '6.56/10.00', '6.56/9.30', '739'], last);
  }
});

test('the other legs, the last-day summary and the hotel line read as before', () => {
  const d = days(trip('1.11', '6.56/10.00  6.56/  9.30'));
  assert.strictEqual(d[0].legs[0].turn, '1.11');
  assert.deepStrictEqual([d[0].dayBlock, d[0].minRest, d[0].hotel], ['4.56', '9.00', 'HOTEL NAME']);
  assert.deepStrictEqual([d[1].dayBlock, d[1].minRest, d[1].tl, d[1].legs[0].fdpMax], ['2.05', '9.00', '2.05', '4.00/9.30']);
});

test('a leg with nothing after it in its duty has no turn', () => {
  assert.strictEqual(legs(trip('1.11', '0.00  6.56/10.00'))[1].turn, null);
});

test('a package saved with the loose value: no alert and no turn in the printed text', () => {
  const app = {};
  vm.runInNewContext(grab('dayAlertTip') + grab('legTurn'), app);
  const day = { legs: [{ turn: '2.30' }, { turn: '9.30', blkMax: '6.56/10.00' }] };
  assert.strictEqual(app.dayAlertTip(day), 'Turn 2.30 (long)');
  assert.deepStrictEqual([app.legTurn(day, 0), app.legTurn(day, 1)], ['2.30', null]);
});
