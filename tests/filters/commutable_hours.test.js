'use strict';

// Commutable, "check-out no later than": from what time a release after midnight is an early-morning release is the
// pilot's choice (default 02:00). One answer in the filter, on the dashboard and in the bid text.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, load } = require('../dates/dates_page.js');

const c = load({ bidPeriodStart: '2026-12-01', bidPeriodEnd: '2026-12-30' });
c.PB.pairings = { lateNightMins: c.lateNightMins, commuteEarlyFrom: c.commuteEarlyFrom, pairingCheckOutMins: c.pairingCheckOutMins };
c.PB.settings = { get: (k, d) => d };
const bidAt = html.indexOf('// PBS BID DOCUMENT — bid lines as data'), bidTo = html.indexOf('// FILTER BUILDER — Avoid/Award mode filters');
vm.runInContext(html.slice(html.indexOf('(function() {', bidAt), html.lastIndexOf('})();', bidTo) + 5), c);
// the dashboard's own counting
const grab = (name) => { const m = new RegExp('\\n  function ' + name + '\\([\\s\\S]*?\\n  }\\n').exec(html.slice(html.indexOf('function calcStats') - 4000)); return m[0]; };
vm.runInContext(['ciMins', 'coMins', 'commute'].map(grab).join('\n'), c);

const clock = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const mins = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
// a trip released at `at`: the last landing is 30 minutes earlier (23:45 → 00:15)
const released = (at) => ({ number: '9001', days: 1, checkIn: '10.00', layoverStations: [],
  tripDays: [{ legs: [{ depTime: '1500', arrTime: clock((mins(at) + 1410) % 1440).replace(':', '') }] }] });
const filter = (early, limit = 1200) => ({ type: 'commutable', mode: 'avoid',
  params: Object.assign({ checkOutBefore: limit }, early == null ? {} : { checkOutEarliest: early }) });

const inFilter = (at, f) => c.pairingFilterKeeps(released(at), f);
const onDashboard = (at, f) => {      // check-in is always fine here, so a trip counts under "Both" or not
  const early = f.params.checkOutEarliest;
  return c.commute([released(at)], 0, f.params.checkOutBefore, early == null ? 120 : early).both === 1;
};
// what PBS does with the lines: a trip that matches one Avoid line is gone
const out = (at) => mins(at) || 1440;      // PBS: 00:00 sharp is 24:00
const holds = (k, at) => k.op === '<' ? out(at) < k.value : k.op === '>' ? out(at) > k.value : assert.fail(k.op);
const inBid = (at, lines) => !lines.some((l) => l.conditions.every((k) => k.prop === 'checkout-time' && holds(k, at)));
const lines = (f) => c.PB.bid.linesFromFilter(f).lines;
const everywhere = (at, f) => {
  const got = [inFilter(at, f), onDashboard(at, f), inBid(at, lines(f))];
  assert.ok(got[0] === got[1] && got[1] === got[2], `${at}: filter ${got[0]}, dashboard ${got[1]}, bid text ${got[2]}`);
  return got[0];
};

test('limit 20:00: the brief\'s release times', () => {
  const at = ['01:15', '01:59', '02:00', '03:30', '19:59', '20:30'];
  assert.deepStrictEqual(at.map((x) => everywhere(x, filter())), [false, false, true, true, true, false], 'saved without the new value');
  assert.deepStrictEqual(at.map((x) => everywhere(x, filter(120))), [false, false, true, true, true, false]);
  assert.strictEqual(everywhere('03:30', filter(300)), false);
  assert.strictEqual(everywhere('01:15', filter(0)), true);
});

test('both ends count to the minute, and every minute of the day has one answer', () => {
  assert.deepStrictEqual(['20:00', '20:01', '04:59', '05:00'].map((x) => everywhere(x, filter(300))), [true, false, false, true]);
  assert.deepStrictEqual(['00:00', '00:15', '23:59'].map((x) => everywhere(x, filter(0))), [false, true, false], '24:00 is late, 00:15 is after midnight');
  for (const early of [undefined, 0, 1, 120, 300]) {
    for (let m = 0; m < 1440; m++) assert.strictEqual(everywhere(clock(m), filter(early)), m > 0 && m >= (early ?? 120) && m <= 1200, clock(m));
  }
});

test('the bid text says the hours', () => {
  const text = (f) => Array.from(lines(f), (l) => c.PB.bid.lineText(l));
  assert.deepStrictEqual(text(filter()), ['Avoid Pairings If Pairing Check-Out Time > 20:00', 'Avoid Pairings If Pairing Check-Out Time < 02:00']);
  assert.deepStrictEqual(text(filter(0)), ['Avoid Pairings If Pairing Check-Out Time > 20:00']);
  assert.deepStrictEqual(text({ type: 'commutable', mode: 'avoid', params: { checkInAfter: 600 } }), ['Avoid Pairings If Pairing Check-In Time < 10:00']);
  // stacked: all of it on one line, and it means the same
  const st = { type: 'pairing-length', subtype: 'exact', mode: 'award', params: { value: 1 }, and: [{ type: 'commutable', params: filter(300).params }] };
  assert.deepStrictEqual(text(st), ['Award Pairings If Pairing Length = 1 Days If Pairing Check-Out Time < 20:01 If Pairing Check-Out Time > 04:59']
    .map((s) => s.replace('= 1 Days', c.PB.bid.lineText(lines(st)[0]).match(/= 1 Days?/)[0])));
});

test('read back: a file gives the same filter, the bid text the same lines', () => {
  for (const early of [undefined, 0, 120, 300]) {
    const f = filter(early);
    const back = c.PB.bid.readSaved(JSON.stringify(c.PB.bid.savedForm([f], null)));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(back.filters)), [f]);
    const bid = c.PB.bid.fromFilters([f]).bid;
    const read = c.PB.bid.parse(c.PB.bid.render(bid).text);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(read)), JSON.parse(JSON.stringify(bid)));
    for (let m = 0; m < 1440; m++) assert.strictEqual(inBid(clock(m), read.groups[0].lines), inFilter(clock(m), f));
  }
});

test('a filter saved before the choice existed, or a damaged one, uses 02:00', () => {
  const old = c.PB.bid.readSaved('[{"type":"commutable","mode":"avoid","params":{"checkInAfter":600,"checkOutBefore":1200}}]');
  assert.strictEqual(old.ok, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(old.filters[0].params)), { checkInAfter: 600, checkOutBefore: 1200 }, 'nothing lost');
  assert.deepStrictEqual(['01:59', '02:00'].map((x) => inFilter(x, old.filters[0])), [false, true]);
  for (const bad of ['05:00', null, -1, 1440, NaN]) assert.strictEqual(c.commuteEarlyFrom({ checkOutEarliest: bad }), 120);
  assert.match(html, /commuteEarly:\s*\{ default: '02:00' \}/);
});
