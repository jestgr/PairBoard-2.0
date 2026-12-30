'use strict';

// Countdown and the timeline's "now": full moments (duty date and time in Zulu), not clock times. Made-up duty.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

// report 08:00 ATL (13:00Z) on 30 December, 3 segments: limit 02:00Z on the 31st; block 1:30: pushback 00:30Z on the 31st
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-30', segments: 3, crewType: '2pilot', restClass: '1', tzMode: 'auto', tzManualZone: '', legs: [],
  reportRaw: '0800', reportMins: 480, rapEnabled: false, rapStartRaw: '', latt: { blockRaw: '1:30' }, ...o });
const show = (now, o) => { const p = openPage(state(o), now); p.latt(); return { p, count: text(p.countdown()), line: p.results() }; };

test('to go, or past: over midnight Zulu, over 12 hours, other days', () => {
  for (const [now, say] of [
    ['2026-12-30T12:00:00Z', '12h 30m'], ['2026-12-31T00:20:00Z', '10m'], ['2026-12-31T00:30:00Z', '00m'], ['2026-12-31T00:40:00Z', 'PAST 10m'],
    ['2026-12-31T13:30:00Z', 'PAST 13h 00m'], ['2027-01-01T01:30:00Z', 'PAST 25h 00m'], ['2026-12-29T12:00:00Z', '36h 30m'], ['2026-12-29T23:30:00Z', '25h 00m']]) {
    assert.match(show(now).count, new RegExp('To pushback: ' + say + '$'), now);
  }
  const x = show('2026-12-30T12:00:00Z', { latt: { flightRaw: '1:05', taxiInRaw: '10' } });
  assert.match(x.count, /To LATT: 12h 45m$/);
});

test('the timeline shows now only on the day of the duty', () => {
  assert.match(show('2026-12-30T18:00:00Z').line, />NOW</);
  assert.match(show('2026-12-31T01:00:00Z').line, />NOW</);
  for (const now of ['2026-12-29T18:00:00Z', '2026-12-31T18:00:00Z', '2026-12-30T12:00:00Z', '2027-01-30T18:00:00Z']) assert.doesNotMatch(show(now).line, />NOW</, now);
});

test('without a duty date: today, unless the duty of yesterday could still be running', () => {
  assert.match(show('2026-12-30T18:00:00Z', { dutyDate: null }).count, /To pushback: 6h 30m$/);
  // report 20:00 ATL = 01:00Z, 1 segment
  const night = { dutyDate: null, reportRaw: '2000', reportMins: 1200, segments: 1 };
  const x = show('2026-12-30T06:30:00Z', night);                    // 01:30 in ATL: on duty since last evening, or planning tonight's?
  assert.match(x.count, /Enter the duty date for the countdown/);
  assert.doesNotMatch(x.count, /To pushback/);
  assert.match(show('2026-12-30T06:30:00Z', { ...night, dutyDate: '2026-12-29' }).count, /To pushback: [45]h/);
  assert.match(show('2026-12-30T20:00:00Z', night).count, /To pushback: 1\dh/);
});

test('the page stays open over midnight: still the same duty', () => {
  const p = openPage(state({ dutyDate: null }), '2026-12-30T23:00:00Z'); p.latt();
  const Real = p.window.Date;
  p.window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super('2026-12-31T06:30:00Z'); } };
  p.tick();
  assert.match(text(p.countdown()), /To pushback: PAST 6h 00m$/);
});

test('a duty read around New Year gets the year that is nearest', () => {
  const date = (now, d) => { const p = openPage(null, now); p.paste('Rpt- 0800 ' + d + '\nDL9001 : ATL-MCO\nDep- 0900 ' + d + '  Arr- 1030 ' + d + '  Blk- 1:30'); return p.saved().dutyDate; };
  assert.strictEqual(date('2026-12-30T12:00:00Z', '02JAN'), '2027-01-02');
  assert.strictEqual(date('2027-01-01T12:00:00Z', '31DEC'), '2026-12-31');
  assert.strictEqual(date('2026-12-30T12:00:00Z', '30DEC'), '2026-12-30');
  assert.strictEqual(date('2026-06-15T12:00:00Z', '09SEP'), '2026-09-09');
});
