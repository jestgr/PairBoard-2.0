'use strict';

// A trip departure is a real date in every bid period, also in those that start or end in another month.
// Made-up trips. OCT starts on the 1st: nothing may change there.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, load, between } = require('./dates_page.js');

const PERIODS = {
  OCT: ['2026-10-01', '2026-10-30'],
  DEC: ['2026-11-30', '2026-12-30'],
  JAN: ['2026-12-31', '2027-01-30'],
  FEB: ['2027-01-31', '2027-03-01'],      // three months
  MAR: ['2027-03-02', '2027-03-31'],
  AUG: ['2026-07-31', '2026-08-30'],
};
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const printed = (key) => MON[+key.slice(5, 7) - 1] + ' ' + +key.slice(8);     // '2026-12-09' → 'DEC 9', as a package has it
const plus = (key, n) => new Date(Date.parse(key + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (key) => new Date(key + 'T00:00:00Z').getUTCDay();
const allDays = ([a, b]) => { const out = []; for (let d = a; d <= b; d = plus(d, 1)) out.push(d); return out; };
const state = (per, more) => Object.assign({ bidPeriodStart: per[0], bidPeriodEnd: per[1] }, more);
const trip = (o) => Object.assign({ number: '1000', days: 1, operatingDays: [], exceptDates: [], tripDays: [{ legs: [] }],
  layoverStations: [], checkIn: '10.00' }, o);
const arr = (x) => Array.from(x);
const whole = (per, o) => trip(Object.assign({ effectiveStart: printed(per[0]), effectiveEnd: printed(per[1]) }, o));
const avoid = (type, subtype, params) => ({ type, subtype, mode: 'avoid', params });

for (const [name, per] of Object.entries(PERIODS)) {
  const days = allDays(per);

  test(`${name}: departures are the real dates, each one its own`, () => {
    const c = load(state(per));
    assert.deepStrictEqual(arr(c.computeOccurrences(whole(per))), days);
    assert.deepStrictEqual(arr(c.computeOccurrences(whole(per, { operatingDays: ['MO', 'WE'] }))),
      days.filter((d) => [1, 3].includes(dow(d))));
    for (const d of days) {
      assert.deepStrictEqual(arr(c.computeOccurrences(trip({ effectiveStart: printed(d), effectiveOnly: true }))), [d]);
      // P8: an EXCEPT date removes that date only
      assert.deepStrictEqual(arr(c.computeOccurrences(whole(per, { exceptDates: [printed(d)] }))), days.filter((x) => x !== d));
    }
  });

  test(`${name}: favourites and pre-awards fall on the trip's own days (P6)`, () => {
    for (const d of days) {
      const p = trip({ days: 2, effectiveStart: printed(d), effectiveOnly: true });
      for (const [pa, hit] of [[plus(d, -1), false], [d, true], [plus(d, 1), true], [plus(d, 2), false]]) {
        const c = load(state(per, { pairings: [p], favorites: new Map([['1000', 1]]), preAwards: new Map([[pa, 'VACATION']]) }));
        assert.deepStrictEqual(arr(c.buildFavSlotMap().dateMap.keys()), [d, plus(d, 1)]);
        assert.strictEqual(c.checkPairingPreAwardConflict(p).hasConflict, hit, `departs ${d}, vacation ${pa}`);
        assert.strictEqual(c.pbPreAwardsConflicts([p]).length, hit ? 1 : 0);
        assert.deepStrictEqual(JSON.parse(JSON.stringify(c.favConflictsOnDate(pa))), hit ? [{ pNum: '1000', startDk: d }] : []);
      }
    }
  });

  test(`${name}: day and date filters read the real date (P7)`, () => {
    const left = (f, p) => { const c = load(state(per, { occurrenceFilters: [f] })); return arr(c.applyOccurrenceFilters(c.computeOccurrences(p), p)); };
    const two = whole(per, { days: 2, tripDays: [{ legs: [], layoverCity: 'CCC', nights: [0, 0] }, { legs: [] }] });
    const d = plus(per[0], 9), e = plus(per[0], 11);
    assert.deepStrictEqual(left(avoid('pairing-dow', undefined, { dows: [0] }), two), days.filter((x) => dow(x) !== 0));
    assert.deepStrictEqual(left(avoid('prefer-off', 'dow', { dows: [0] }), two), days.filter((x) => dow(x) !== 0 && dow(plus(x, 1)) !== 0));
    assert.deepStrictEqual(left(avoid('prefer-off', 'dates', { dates: [d] }), two), days.filter((x) => x !== d && plus(x, 1) !== d));
    assert.deepStrictEqual(left(avoid('prefer-off', 'range', { start: d, end: e }), two), days.filter((x) => plus(x, 1) < d || x > e));
    assert.deepStrictEqual(left(avoid('layover-dow', undefined, { dows: [2] }), two), days.filter((x) => dow(x) !== 2));
    assert.deepStrictEqual(left(avoid('layover-range', undefined, { start: d, end: e }), two), days.filter((x) => x < d || x > e));
    assert.deepStrictEqual(left(avoid('carry-out', undefined, {}), two), days.slice(0, -1));
  });

  test(`${name}: the trip window's calendar shows, greys and crosses out the same dates`, () => {
    const p = whole(per), sun = avoid('pairing-dow', undefined, { dows: [0] });
    const crossed = days.find((x) => dow(x) === 3);
    const c = load(state(per, { pairings: [p], occurrenceFilters: [sun], excludedOccurrences: new Map([['1000', new Set([crossed])]]) }));
    c.applyFilters();
    assert.deepStrictEqual(arr(c.appState.survivingMap.get('1000')), days.filter((x) => dow(x) !== 0 && x !== crossed));
    c.renderPairingCalendar(p, c.appState.priorSurvivingMap.get('1000'), new Set([crossed]));
    const h = c.els['pb-pairing-modal-calendar'].innerHTML;
    const tapped = (fn) => Array.from(h.matchAll(new RegExp(fn + "\\(event, '1000', '([^']*)'\\)", 'g')), (m) => m[1]);
    assert.deepStrictEqual(tapped('pbToggleOccurrence'), days.filter((x) => dow(x) !== 0));
    // a trip released the next day shows a grey bar on Monday too: that box names the Sunday
    const sundays = days.filter((x) => dow(x) === 0);
    assert.deepStrictEqual(Array.from(new Set(tapped('pbShowGreyReason'))), sundays);
    assert.match(h, new RegExp('>' + days.length + ' occurrences<'));
    c.filterDescription = () => 'no Sundays';
    c.pbShowGreyReason(null, '1000', sundays[1]);
    const lbl = printed(sundays[1]).replace(/^(.)(..)/, (m, a, b) => a + b.toLowerCase());
    assert.strictEqual(c.els['pb-pairing-cal-reason'].textContent, `Departure ${lbl}: removed by no Sundays`);
  });
}

test('P8: Nov 30 and Dec 30 are two departures', () => {
  const c = load(state(PERIODS.DEC));
  const p = whole(PERIODS.DEC, { operatingDays: ['MO', 'WE'] });
  const all = arr(c.computeOccurrences(p));
  assert.strictEqual(new Set(all).size, 10);
  assert.strictEqual(c.applyOccurrenceFilters(all, p).size, 10);
  const x = arr(c.computeOccurrences(whole(PERIODS.DEC, { operatingDays: ['MO', 'WE'], exceptDates: ['DEC 30'] })));
  assert.strictEqual(x.length, 9);
  assert.ok(x.includes('2026-11-30') && !x.includes('2026-12-30'));
});

test('P9: "commutable, released by 20:00" refuses a release after midnight', () => {
  const c = load(state(PERIODS.OCT));
  const f = avoid('commutable', undefined, { checkOutBefore: 1200 });
  const ok = (arrTime) => c.pairingFilterMatch(trip({ tripDays: [{ legs: [{ depTime: '1500', arrTime }] }] }), f);
  assert.deepStrictEqual(['1845', '1930', '1931', '2345', '2359', '0005', '0045', '0129'].map(ok),
    [true, true, false, false, false, false, false, false]);
  assert.deepStrictEqual(['0130', '0645'].map(ok), [true, true], 'a red-eye landing in the morning is still commutable');
  // a check-out time filter is a clock time, as PBS has it
  assert.strictEqual(c.pairingFilterMatch(trip({ tripDays: [{ legs: [{ depTime: '1500', arrTime: '0045' }] }] }),
    { type: 'pairing', subtype: 'checkout-time', params: { op: 'before', mins: 120 } }), true);
});

test('P11: every bid month without dates follows the one before, no gap or overlap; FEB is 31 Jan – 1 Mar', () => {
  const src = between('var DELTA_BID_SCHEDULE = {', 'function ensureBidPeriod');
  const key = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const app = (mon, year) => {
    const c = { appState: { bidMonth: mon, pairings: [{ effectiveStart: 'x ' + year }] } };
    vm.runInNewContext(src, c);
    const r = c.deriveBidPeriodFromMonth();
    return [key(r.start), key(r.end), r.days];
  };
  const table = { appState: {} };
  vm.runInNewContext(src, table);
  const imp = { window: { _pbBidPeriods: table.BidPeriods } };   // the importer asks the same function
  vm.runInNewContext(between('function parseBidPeriod(', '// MONTHLY TIMELINE PARSING (page 2)'), imp);
  let last = '2026-12-31';                    // the end of DEC 2026, as printed
  for (const year of [2027, 2028, 2029]) {    // 2028 is a leap year
    for (const mon of MON) {
      const [start, end, days] = app(mon, year);
      assert.strictEqual(start, plus(last, 1), `${mon} ${year} starts the day after the month before ends`);
      const r = imp.parseBidPeriod('', mon, year);
      assert.deepStrictEqual([r.start, r.end, r.days], [start, end, days], `${mon} ${year}: the importer too`);
      last = end;
    }
    assert.deepStrictEqual(app('FEB', year), [`${year}-01-31`, `${year}-03-01`, year === 2028 ? 31 : 30]);
    assert.deepStrictEqual(app('MAR', year), [`${year}-03-02`, `${year}-03-31`, 30]);
  }
});

test('old saves: crossed-out dates, stars and filters of an earlier version still count', () => {
  const p = whole(PERIODS.DEC), q = whole(PERIODS.DEC, { number: '2000' });
  // as v2.0.20 wrote them: real dates; and one from the conflict pop-up of a period starting 30 Nov ("28 Nov")
  const c = load(state(PERIODS.DEC, { pairings: [p, q], favorites: new Map([['1000', 1]]) }));
  c.pbLoadExcludedOccurrences('{"1000":["2026-12-10","2026-11-28"],"9999":["2026-12-01"]}');
  // filters saved before Nov 2026 have no year ('DEC09'), later ones do
  const start = html.indexOf('// PBS BID DOCUMENT — bid lines as data'), stop = html.indexOf('// FILTER BUILDER — Avoid/Award mode filters');
  const b = { PB: {}, console };
  vm.runInNewContext(html.slice(html.indexOf('(function() {', start), html.lastIndexOf('})();', stop) + 5), b);
  const saved = b.PB.bid.readSaved(JSON.stringify([avoid('prefer-off', 'dates', { dates: ['DEC09', 'NOV30'] }),
    avoid('prefer-off', 'dates', { dates: ['2026-12-20'] })]));
  assert.strictEqual(saved.ok, true);
  c.appState.occurrenceFilters = saved.filters;
  c.applyFilters();
  const gone = (n) => allDays(PERIODS.DEC).filter((d) => !c.appState.survivingMap.get(n).has(d));
  assert.deepStrictEqual(gone('1000'), ['2026-11-30', '2026-12-09', '2026-12-10', '2026-12-20']);
  assert.deepStrictEqual(gone('2000'), ['2026-11-30', '2026-12-09', '2026-12-20']);
  assert.deepStrictEqual(arr(c.appState.excludedOccurrences.get('1000')), ['2026-12-10', '2026-11-28'], 'the save itself is not changed');
  assert.ok(c.buildFavSlotMap().dateMap.has('2026-12-08') && !c.buildFavSlotMap().dateMap.has('2026-12-10'));
});
