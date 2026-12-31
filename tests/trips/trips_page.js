'use strict';

// Package text → trips as the app has them (parser + settleTrip), and the code that shows them, out of index.html in a Node
// sandbox. PB_HTML = another index.html to run it on. All trips in these tests are made up.

const vm = require('node:vm');
const { load: base, grab, html, plain } = require('../rotation/rotation_page.js');

const names = ['faceClock', 'faceMins', 'pairingCheckInMins', 'tripLength', 'bidDays', 'legIsRedeye', 'zoneOffset', 'settleTrip', 'layoverNights', 'dutyDays', 'landsAt', 'dayAfterRest', 'rereadTrip', 'occurrenceDate',
  'legTurn', 'decToHHMM', 'formatPairingDisplay', 'pairingLayovers', 'layoverOn', 'flightLegs', 'deadheadEnds', 'pairingMaxDutyLegs', 'pairingTotalLegs', 'getUSHoliday', 'holidayPays'];
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('not in index.html: ' + from); return html.slice(a, b); };

function load() {
  const c = base();
  c.PB.log = { warn() {} }; c.PB.settings = { get: (k, d) => d };
  vm.runInContext('var _zoneOffsets = {};\n' + names.map(grab).join('\n') + '\n' + cut('// FILTER MATCHING — does a pairing match', '// \'Dec 6\' for a').replace(/^/, '// ') +
    '\n' + cut('var SHORT_REST_MIN', '// ── end of THE CARD\'S MENU ──') + '\n' + grab('dayAlertTip'), c, { filename: 'index.html#trips' });
  c.range = { start: new Date(2026, 11, 1), end: new Date(2026, 11, 30) };
  c.trips = (text) => plain(c.parsePairings(text, 'CA').pairings.map((p) => c.settleTrip(p, c.range)));
  return c;
}

// legs: 'A  9001  LAX  2230  ATL  0545  4.15  739  2' …; each string one printed line
const trip = (lines, more) => ['#9001  TU  EFFECTIVE  ' + ((more && more.date) || 'DEC01') + '  ONLY  CHECK-IN  AT  ' + ((more && more.checkIn) || '10.00'),
  'DAY  FLIGHT  T  DEPARTS  ARRIVES  C  BLK.  TURN  BLK/MAX  FDP/MAX  PWA  FDP/MAX', ...lines,
  'TOTAL  CREDIT  9.00TL  9.00BL  .00CR  9.00FDP  TAFB  ' + ((more && more.tafb) || '30.00'), 'TOTAL  PAY  9:00TL  .00SIT  .00EDP  .00HOL  .00CARVE'].join('\n');

module.exports = { load, trip, plain, html };
