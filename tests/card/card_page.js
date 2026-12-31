'use strict';

// The card's own code (strip, dots, menu) out of index.html in a Node sandbox. Made-up trip: the one the Android app's
// TripFaceTest uses, so both apps are held to the same answers. PB_HTML = another index.html to run it on.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const L = html.split('\n');
function grab(name) {
  const i = L.findIndex((l) => l.startsWith('function ' + name + '('));
  if (i < 0) throw new Error('not in index.html: ' + name);
  let j = i;
  if (!/}\s*(\/\/.*)?$/.test(L[i])) while (L[j] !== '}') j++;
  return L.slice(i, j + 1).join('\n');
}
function between(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('not in index.html: ' + from);
  return html.slice(a, b);
}
const code = ['legTurn', 'dayAlertTip', 'occurrenceDate', 'dateToKey', 'localDKey', 'getUSHoliday', 'holidayPays', 'escapeHtml', 'decToHHMM', 'computeEfficiencyMetrics', 'extraSort', 'creditPerDay', 'bidDays', 'pairingCheckInMins'].map(grab).join('\n') +
  '\n// ' + between('// TRIP FACE — ', '// ── end of THE CARD\'S MENU ──');

const plain = (x) => JSON.parse(JSON.stringify(x));      // out of the sandbox: the same kind of object
function load(extra) {
  const c = Object.assign({ console, PB: { settings: { get: (k, d) => d, schema: {} } }, appState: {} }, extra);
  vm.createContext(c); vm.runInContext(code, c, { filename: 'index.html#card' });
  return c;
}

const leg = (dep, dt, arr, at, block, more) => Object.assign({ flightNum: '1', depCity: dep, depTime: dt, arrCity: arr, arrTime: at, block, isDH: false, isRedeye: false }, more);
const day = (letter, legs, more) => Object.assign({ letter, legs, layoverCity: null, hotel: null, restTime: null, dayBlock: null, minRest: null, tl: null, arrLayoverMismatch: false }, more);
// 3 days: A evening out, layover XXA (12:00), B two legs, one a deadhead, rest 10:30, C home
const trip = (more) => Object.assign({
  id: 'p_9001', number: '9001', operatingDays: ['WE'], checkIn: '17.00', days: 3,
  tripDays: [
    day('A', [leg('BAS', '1800', 'XXA', '2100', '3.00')], { layoverCity: 'XXA', hotel: 'HOTEL XXA', restTime: '12.00', dayBlock: '3.00', minRest: '9.00', tl: '3.00' }),
    day('B', [leg('XXA', '1000', 'XXB', '1200', '2.00'), leg('XXB', '1300', 'XXC', '1500', '2.00', { isDH: true, blkMax: '11.40/12.00' })],
      { layoverCity: 'XXC', hotel: 'HOTEL XXC', restTime: '10.30', dayBlock: '4.00', minRest: '9.00', tl: '4.00', arrLayoverMismatch: true }),
    day('C', [leg('XXC', '0700', 'BAS', '0900', '2.00')], { dayBlock: '8.45', minRest: '9.00', tl: '2.00' }),
  ],
  layoverStations: ['XXA', 'XXC'], creditHours: 9, blockHours: 9, tafbHours: 40, tafbRaw: '40.00', payTL: 10,
}, more);

module.exports = { html, load, grab, between, plain, trip, day, leg };
