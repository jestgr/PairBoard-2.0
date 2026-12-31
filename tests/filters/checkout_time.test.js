'use strict';

// The Check-Out Time filter compares a clock time, as PBS does: a landing at 23:45 is a release at 00:15. A release at 00:00
// sharp is 24:00, the end of the day before.
// The dashboard's check-out chart and the bid text use the same time.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, load } = require('../dates/dates_page.js');

const c = load({ bidPeriodStart: '2026-12-01', bidPeriodEnd: '2026-12-30' });
c.PB.pairings = { lateNightMins: c.lateNightMins, commuteEarlyFrom: c.commuteEarlyFrom, pairingCheckOutMins: c.pairingCheckOutMins };
const bidAt = html.indexOf('// PBS BID DOCUMENT — bid lines as data'), bidTo = html.indexOf('// FILTER BUILDER — Avoid/Award mode filters');
vm.runInContext(html.slice(html.indexOf('(function() {', bidAt), html.lastIndexOf('})();', bidTo) + 5), c);
const dash = html.slice(html.indexOf('function calcStats') - 4000);
const grab = (name) => new RegExp('\\n  function ' + name + '\\([\\s\\S]*?\\n  }\\n').exec(dash)[0];
vm.runInContext(['ciMins', 'coMins', 'renderTimeSpread'].map(grab).join('\n'), c);

const clock = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const mins = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
const landed = (arrTime) => ({ number: '9001', days: 1, checkIn: '10.00', layoverStations: [], tripDays: [{ legs: [{ depTime: '1500', arrTime }] }] });
const released = (m) => landed(clock((m + 1410) % 1440).replace(':', ''));      // the last landing is 30 minutes earlier
const filter = (params, mode) => ({ type: 'pairing', subtype: 'checkout-time', mode: mode || 'avoid', params });
const before = (t) => filter({ op: 'before', mins: mins(t) });
const after = (t) => filter({ op: 'after', mins: mins(t) });
const between = (a, b) => filter({ op: 'range', from: mins(a), to: mins(b) });

const EDGES = ['23:59', '00:00', '00:15', '00:29', '00:30'];
const at = (f) => EDGES.map((t) => c.pairingFilterMatch(released(mins(t)), f));

test('release around midnight: before, after, between', () => {
  assert.deepStrictEqual(at(before('05:00')), [false, false, true, true, true]);
  assert.deepStrictEqual(at(after('20:00')), [true, true, false, false, false]);
  assert.deepStrictEqual(at(between('00:00', '00:29')), [false, false, true, true, false]);
  assert.deepStrictEqual(at(between('20:00', '23:59')), [true, false, false, false, false]);
  // the limit itself: before and after leave it out, between takes both ends
  assert.deepStrictEqual(at(before('00:15')), [false, false, false, false, false]);
  assert.deepStrictEqual(at(after('00:15')), [true, true, false, true, true]);
  assert.deepStrictEqual(at(before('00:00')), [false, false, false, false, false]);
  assert.deepStrictEqual(at(after('23:59')), [false, true, false, false, false], 'only 24:00 is later than 23:59');
});

test('Avoid drops, and the trip without a landing time is not judged', () => {
  assert.strictEqual(c.pairingFilterKeeps(landed('2345'), before('05:00')), false);
  assert.strictEqual(c.pairingFilterKeeps(landed('2345'), after('20:00')), true);
  assert.strictEqual(c.pairingFilterMatch(landed(null), before('05:00')), null);
});

test('every minute of the day: the filter does what its PBS line says', () => {
  const holds = (k, m) => k.op === '<' ? m < k.value : k.op === '>' ? m > k.value : k.op === 'between' ? m >= k.value && m <= k.value2 : assert.fail(k.op);
  for (const f of [before('05:00'), after('20:00'), between('00:00', '00:29'), between('18:00', '23:59')]) {
    const lines = c.PB.bid.linesFromFilter(f).lines;
    assert.strictEqual(lines.length, 1);
    for (let m = 0; m < 1440; m++) {
      assert.strictEqual(c.pairingCheckOutMins(released(m)), m);
      assert.strictEqual(c.pairingFilterMatch(released(m), f), lines[0].conditions.every((k) => holds(k, m || 1440)), clock(m));
    }
  }
});

test('Commutable keeps its own rule: every minute, limits and early-morning times', () => {
  for (const early of [undefined, 0, 1, 15, 30, 120, 300]) for (const limit of [0, 20, 300, 1200, 1439]) {
    const f = { type: 'commutable', mode: 'avoid', params: Object.assign({ checkOutBefore: limit }, early == null ? {} : { checkOutEarliest: early }) };
    for (let m = 0; m < 1440; m++) assert.strictEqual(c.pairingFilterKeeps(released(m), f), m > 0 && m >= (early ?? 120) && m <= limit, `${clock(m)} early ${early} limit ${limit}`);
  }
});

test('dashboard: the check-out chart counts a release after midnight in the first bar', () => {
  const out = c.renderTimeSpread([landed('2345'), landed('2329'), landed('0445')]).split('Check-Out')[1];
  assert.deepStrictEqual(out.match(/>(\d+)<\/div>/g).map((s) => +s.slice(1, -6)).filter((n, i) => i % 2 === 0), [1, 1, 0, 0, 0, 1]);
});
