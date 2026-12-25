'use strict';

// "EXCPT MO TU FR" = every day except those. Made-up trips, in the form the package is saved in.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, load, between } = require('./dates_page.js');

const arr = (x) => Array.from(x);
const WEEK = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const days = (n = 30) => Array.from({ length: n }, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'));
const dow = (k) => WEEK[new Date(k + 'T00:00:00Z').getUTCDay()];
const page = () => load({ bidPeriodStart: '2026-12-01', bidPeriodEnd: '2026-12-30' });
const trip = (head, o) => Object.assign({ number: '9001', days: 1, operatingDays: head.match(/\b(MO|TU|WE|TH|FR|SA|SU)\b/g) || [],
  exceptDays: /EXCPT/.test(head), exceptDates: [], effectiveStart: 'DEC 01', effectiveEnd: 'DEC 30', checkIn: '10.00', flags: [],
  layoverStations: [], tripDays: [{ legs: [] }], rawBlock: ['#9001  ' + head.replace(/ /g, '  ') + '  EFFECTIVE  DEC01-DEC.  30  CHECK-IN  AT  10.00'] }, o);

test('EXCPT weekdays are the days the trip does not go', () => {
  const c = page();
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('EXCPT MO TU FR'))), days().filter((d) => !['MO', 'TU', 'FR'].includes(dow(d))));
  // an EXCEPT date comes off as well
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('EXCPT SA SU', { exceptDates: ['DEC 10', 'DEC 12'] }))),
    days().filter((d) => !['SA', 'SU'].includes(dow(d)) && d !== '2026-12-10'));
  // no saved header line: the stored days and the mark are enough
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('EXCPT MO TU FR', { rawBlock: undefined }))),
    days().filter((d) => !['MO', 'TU', 'FR'].includes(dow(d))));
  // without EXCPT nothing changed, and no days printed = every day
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('MO TU FR'))), days().filter((d) => ['MO', 'TU', 'FR'].includes(dow(d))));
  assert.deepStrictEqual(arr(c.computeOccurrences(trip(''))), days());
});

test('EXCPT followed by dates leaves out those dates, not weekdays', () => {
  const c = page();
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('EXCPT DEC 10'))), days().filter((d) => d !== '2026-12-10'));
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('EXCPT SU DEC10 DEC. 14'))),
    days().filter((d) => dow(d) !== 'SU' && d !== '2026-12-10' && d !== '2026-12-14'));
  assert.deepStrictEqual(arr(c.computeOccurrences(trip('MO TU EXCPT DEC 07'))),
    days().filter((d) => ['MO', 'TU'].includes(dow(d)) && d !== '2026-12-07'));
});

test('the days are shown as the package prints them, everywhere', () => {
  const c = page();
  assert.match(c.formatPairingDisplay(trip('EXCPT MO TU FR')), /^#9001 {2}EXCPT MO TU FR {2}EFFECTIVE/);
  assert.match(c.formatPairingDisplay(trip('WE SA')), /^#9001 {2}WE SA {2}EFFECTIVE/);
  // card, trip window title and dashboard ask the one rule; nothing else reads the printed days
  const app = html.slice(html.indexOf('PB.pairings = {'));
  const readers = app.split('\n').filter((l) => /\.operatingDays\b/.test(l) && !/^\s*\/\//.test(l) && !/p\.operatingDays = before/.test(l));
  assert.strictEqual(readers.length, 1, 'only tripDayRule reads p.operatingDays:\n' + readers.join('\n'));
  assert.deepStrictEqual(arr(c.tripDayRule(trip('EXCPT MO TU FR')).days), ['WE', 'TH', 'SA', 'SU'], 'dashboard: operating day density');
});

test('a filter on departure days works on the real days', () => {
  const c = page(), p = trip('EXCPT MO TU FR');
  c.appState.pairings = [p];
  c.appState.occurrenceFilters = [{ type: 'pairing-dow', mode: 'avoid', params: { dows: [1, 2, 5] } }];
  c.applyFilters();
  assert.strictEqual(c.appState.filteredPairings.length, 1);
  assert.deepStrictEqual(arr(c.appState.survivingMap.get('9001')), arr(c.computeOccurrences(p)), 'avoiding the excepted days takes nothing away');
});

test('the importer reads the header the same way', () => {
  const c = { console: { log() {} } };
  vm.runInNewContext('const COL_BREAK = "";\n' + between('function parsePairings(fullText, seat) {', '// TRIP LIST & FILTERS'), c);
  const out = c.parsePairings(['#9001  EXCPT  MO  TU  EFFECTIVE  DEC01-DEC.  30  CHECK-IN  AT  10.00', 'EXCPT  DEC  10',
    'A  9001  AAA  1100  BBB  1200  1.00  2'].join('\n'), 'CA').pairings;
  assert.strictEqual(out.length, 1);
  assert.deepStrictEqual(arr(out[0].exceptDates), ['DEC 10']);
  assert.deepStrictEqual(arr(page().computeOccurrences(out[0])), days().filter((d) => !['MO', 'TU'].includes(dow(d)) && d !== '2026-12-10'));
});
