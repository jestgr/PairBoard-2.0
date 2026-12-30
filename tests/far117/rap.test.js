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

// [latest takeoff (from the block alone the same as the pushback), latest pushback]
const takeoff = (o) => { const l = openPage(state(o)).latt(); return [l.LATT_Z == null ? null : local(l.LATT_Z, ATL), local(l.PUSH_Z, ATL)]; };

test('latest takeoff and pushback start from the RAP limit when that is earlier', () => {
  assert.deepStrictEqual(takeoff({ rap: '0500', report: '1400', block: '0200' }), ['19:00', '19:00']);        // limit 21:00
  assert.deepStrictEqual(takeoff({ rap: '0500', report: '1400', block: '0200', out: '20', in: '10' }), ['19:00', '19:00']);   // block holds both taxis
  assert.deepStrictEqual(takeoff({ report: '1400', block: '0200' }), ['00:00 (+1)', '00:00 (+1)']);                // no RAP: 14:00 + 12 - 2
  assert.deepStrictEqual(takeoff({ rap: '1300', report: '1400', block: '0200' }), ['00:00 (+1)', '00:00 (+1)']);   // RAP limit later than the FDP limit
  assert.deepStrictEqual(takeoff({ rap: '1500', report: '0030', block: '0200' }), ['02:00', '02:00']);        // limit 04:00
});

test('the LATT card and the countdown show the RAP-limited time', () => {
  const page = openPage(state({ rap: '0500', report: '1400', block: '0200', out: '20' }), '2026-12-24T22:00:00Z');   // 17:00 ATL
  page.latt();
  assert.match(text(page.lattCard()), /Latest Legal Block-In 02:00Z \(\+1\) 21:00L/);
  assert.match(text(page.lattCard()), /Latest Pushback .* 00:00Z \(\+1\) 19:00L/);
  assert.match(text(page.lattCard()), /Cautious Takeoff .* 00:00Z \(\+1\) 19:00L/);
  assert.match(text(page.countdown()), /To pushback: 2h 00m To LATT: 2h 00m/);
});

test('Calculate also renews a latest takeoff that is already on the page', () => {
  const page = openPage(state({ report: '1400', block: '0200' }));
  page.latt();
  assert.match(text(page.lattCard()), /00:00L/);
  const chk = page.el('f117-rap-on'), start = page.el('f117-rap-start');
  chk.checked = true; chk.fire('change');
  start.value = '0500'; start.fire('blur');
  page.calc();
  assert.match(text(page.lattCard()), /19:00L/);
  assert.doesNotMatch(text(page.lattCard()), /00:00L/);
});

test('Calculate LATT uses the inputs as they are now, not the last Calculate', () => {
  const page = openPage(state({ report: '1400', block: '0200' }));
  page.calc();
  const chk = page.el('f117-rap-on'), start = page.el('f117-rap-start');
  chk.checked = true; chk.fire('change');
  start.value = '0500'; start.fire('blur');
  assert.strictEqual(local(page.latt().PUSH_Z, ATL), '19:00');
});

test('no takeoff possible any more: plain words, no time to take off, no countdown', () => {
  for (const [o, why] of [
    [{ rap: '0600', report: '0500', block: '0200' }, /RAP started at 06:00 \(ATL\)/],                     // RAP limit before the report
    [{ rap: '1500', report: '0030', block: '0400' }, /pushback would have to be at 00:00L/],               // limit 04:00, block 4:00
    [{ rap: '1500', report: '0030', block: '0330', out: '40' }, /pushback would have to be at 00:30L/],
    [{ report: '1400', block: '1300' }, /pushback would have to be at 13:00L/],                            // no RAP, block longer than the FDP
  ]) {
    const page = openPage(state(o));
    page.latt();
    const card = page.lattCard();
    assert.match(text(card), /No legal takeoff/, JSON.stringify(o));
    assert.match(text(card), why);
    assert.doesNotMatch(card, /Latest Acceptable Takeoff|Cautious|Latest Pushback|f117-countdown/);
    assert.doesNotMatch(page.results(), />LATT</, 'no LATT mark on the timeline');
    assert.deepStrictEqual(page.errors, []);
  }
});

test('a state saved by an older version opens', () => {
  const old = state({ report: '0600', crewType: '3pilot' });
  delete old.rapEnabled; delete old.rapStartRaw; delete old.tzManualZone;
  const page = openPage(old);
  assert.match(text(page.results()), /Max FDP 16:00/);
  assert.deepStrictEqual(page.errors, []);
  assert.match(text(openPage(null).lattCard()), /^$/);
});

test('RAP the evening before a clock change uses that evening\'s own time', () => {
  // 1 Nov 2026, clocks back: 22:00 EDT = 02:00Z, + 16 = 18:00Z = 13:00 EST (16 real hours, 15 on the clock)
  assert.strictEqual(limit({ dutyDate: '2026-11-01', rap: '2200', report: '0500' }, -300), '13:00');
  // 14 Mar 2027, clocks forward: 22:00 EST = 03:00Z, + 16 = 19:00Z = 15:00 EDT
  assert.strictEqual(limit({ dutyDate: '2027-03-14', rap: '2200', report: '0500' }, -240), '15:00');
});
