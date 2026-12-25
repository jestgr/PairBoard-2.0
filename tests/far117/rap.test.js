'use strict';

// Reserve period (RAP) limits, §117.21(c)(3) and (4), and the latest takeoff that follows from them.
// Expected times are worked out by hand from the regulation. ATL = UTC-5, LAX = UTC-8 in December.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const ATL = -300, LAX = -480;
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// minutes Zulu counted from the report date → local clock with the day
const local = (z, off) => { const m = z + off, d = Math.floor(m / 1440); return hm(m - d * 1440) + (d ? ` (${d > 0 ? '+' : ''}${d})` : ''); };
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-24', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', legs: [], ...o,
  reportMins: +o.report.slice(0, 2) * 60 + +o.report.slice(2), reportRaw: o.report,
  rapEnabled: !!o.rap, rapStartRaw: o.rap || '',
  latt: { blockRaw: o.block || '', taxiOutRaw: o.out || '', taxiInRaw: o.in || '' } });
const limit = (o, off = ATL) => local(openPage(state(o)).calc().llbiZ, off);

test('RAP before midnight, report after midnight: the RAP started the evening before', () => {
  assert.strictEqual(limit({ rap: '1500', report: '0030' }), '04:00');                 // 15:00 + 9 + 4 = 04:00, not 00:30 + 9
  assert.strictEqual(limit({ rap: '2200', report: '0200' }), '11:00');                 // both limits give 11:00
  assert.strictEqual(limit({ rap: '1400', report: '2300' }), '04:00 (+1)');            // same evening: 14:00 + 10 + 4
});

test('RAP in base time, report in departure-airport time: compared in Zulu', () => {
  const lax = { depApt: 'LAX', rap: '2200', report: '2330' };                          // 23:30 LAX = 02:30 ATL
  assert.strictEqual(limit(lax, LAX), '08:00 (+1)');                                   // 22:00 ATL + 9 + 4 = 11:00 ATL
  assert.strictEqual(limit(lax, ATL), '11:00 (+1)');
  assert.strictEqual(limit({ depApt: 'LAX', rap: '0600', report: '0800' }, ATL), '22:00');                 // 08:00 LAX = 11:00 ATL; 06:00 + 16, not 11:00 + 14
});

test('RAP that starts at the report time is that same moment, not the day before', () => {
  assert.strictEqual(limit({ rap: '0500', report: '0500' }), '17:00');
});

test('RAP limit before the report: said in plain words, no normal-looking limit', () => {
  const page = openPage(state({ rap: '0600', report: '0500' }));                       // RAP 06:00 the day before, over at 22:00
  page.calc();
  const shown = text(page.results());
  assert.match(shown, /No legal duty time left/);
  assert.match(shown, /started at 06:00 \(ATL\), 23:00 before this report/);
  assert.match(shown, /LLBI None/);
  assert.doesNotMatch(shown, /FDP Timeline/);
  assert.deepStrictEqual(page.errors, []);
});

test('16-hour cap: 2 pilots only', () => {
  assert.strictEqual(limit({ rap: '0500', report: '0800' }), '21:00');                                     // 14 + 4 = 18, capped at 16
  assert.strictEqual(limit({ crewType: '3pilot', rap: '0500', report: '1400' }), '01:00 (+1)');            // 16 + 4
  assert.strictEqual(limit({ crewType: '4pilot', rap: '0500', report: '1400' }), '03:30 (+1)');            // 18:30 + 4
  assert.strictEqual(limit({ crewType: '4pilot', restClass: '3', rap: '0500', report: '1400' }), '23:30'); // 14:30 + 4
  assert.strictEqual(limit({ crewType: '3pilot', rap: '1300', report: '1400' }), '06:00 (+1)');            // the FDP limit is earlier
});
