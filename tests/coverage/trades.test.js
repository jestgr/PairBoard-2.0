'use strict';

// Res Coverage: does a trade go through? Margins (available − required) of the dropped and the added days → verdict.

const test = require('node:test');
const assert = require('node:assert');
const { app } = require('./coverage_page.js');

const pad = (n) => String(n).padStart(2, '0');
const CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// drop / add: [[month, day, margin], …]; today = when the pilot looks
function trade(today, drop, add) {
  const a = app(today), map = {}, marks = {};
  for (const [list, mark] of [[drop, 'drop'], [add, 'pick']]) for (const [m, d, margin] of list) {
    const key = pad(d) + CODES[m - 1];
    map[key] = { date: key, dayNum: d, month: CODES[m - 1], reqd: 10, avail: 10 + margin, margin };
    marks[key] = mark;
  }
  return a.rc.evaluateTripTrade(map, marks);
}
const row = (m, first, ...margins) => margins.map((x, i) => [m, first + i, x]);
const says = (r) => r.explanation;

test('the examples of the handbook', () => {
  const cases = [
    ['normal, sums', [2026, 11, 5], row(11, 10, 1, -1, -3), row(11, 14, -3, 2, -2), 'PASS'],
    ['normal, none below zero', [2026, 11, 5], row(11, 10, 0, 1, 3), row(11, 14, 3, 2, 2), 'PASS'],
    ['holiday, −3 not covered', [2026, 8, 25], row(9, 5, 1, -1, -3), row(9, 14, -3, 2, -2), 'FAIL'],
    ['holiday, none below zero', [2026, 8, 25], row(9, 5, 1, 0, 3), row(9, 14, 3, 2, 2), 'PASS'],
    ['Christmas, 0 inside', [2026, 12, 5], row(12, 22, -1, 0, 3), row(12, 14, -3, 2, -2), 'FAIL'],
    ['Christmas, −1 just outside', [2026, 12, 5], row(12, 22, -1, 1, 3), row(12, 14, 3, 2, -2), 'PASS'],
  ];
  for (const [name, today, drop, add, want] of cases) {
    const r = trade(today, drop, add);
    assert.strictEqual(r.status, want, name + ': ' + says(r));
    assert.strictEqual(r.shouldGoThrough, want === 'PASS');
    assert.match(says(r), /Coverage changes with every run\./);
  }
});

test('normal swap: only days below zero are added up; a tie is denied', () => {
  const t = (d, a) => trade([2026, 11, 5], row(11, 10, ...d), row(11, 14, ...a));
  assert.strictEqual(t([-4], [-5]).status, 'PASS');
  assert.strictEqual(t([-4], [-4]).status, 'FAIL');
  assert.strictEqual(t([-4], [-5, 9]).status, 'PASS');       // a good added day doesn't take away
  assert.strictEqual(t([9, -4], [-3]).status, 'FAIL');       // a good dropped day doesn't help
  assert.strictEqual(t([-1], [0, 3]).status, 'FAIL');
  assert.strictEqual(t([0], [0]).status, 'PASS');
  assert.strictEqual(t([2, 1], [8, 8]).status, 'PASS');      // every dropped day above 0
  assert.match(says(t([-4], [-4])), /−4.*−4/);
});

test('drop only: every day above 0; in a holiday period it can be refused all the same', () => {
  assert.strictEqual(trade([2026, 11, 5], row(11, 10, 1, 2), []).status, 'PASS');
  assert.strictEqual(trade([2026, 11, 5], row(11, 10, 1, 0), []).status, 'FAIL');
  assert.doesNotMatch(says(trade([2026, 11, 5], row(11, 10, 1), [])), /holiday/i);
  const r = trade([2026, 8, 25], row(9, 6, 5), []);
  assert.deepStrictEqual([r.status, r.mayRefuse], ['PASS', true]);
  assert.match(says(r), /Labor Day.*can be refused whatever the coverage/);
});

test('added days only, or nothing: as before', () => {
  assert.strictEqual(trade([2026, 11, 5], [], row(11, 10, -9)).status, 'PASS');
  assert.strictEqual(trade([2026, 11, 5], [], []).status, 'IDLE');
});

test('holiday: one added day may serve several dropped days; the same margin is not worse', () => {
  const t = (d, a) => trade([2026, 8, 25], row(9, 5, ...d), row(9, 14, ...a)).status;
  assert.deepStrictEqual([t([-1, -2], [-3]), t([-1, -2], [-2]), t([-1], [-1]), t([0, 2], [5])], ['PASS', 'FAIL', 'FAIL', 'PASS']);
});

test('Thanksgiving and Christmas: a dropped day inside must be above 0, whatever is added', () => {
  assert.strictEqual(trade([2026, 11, 5], [[11, 25, 0]], [[11, 10, -9]]).status, 'FAIL');       // Thanksgiving 26 Nov 2026: 24-27
  assert.strictEqual(trade([2026, 11, 5], [[11, 28, 0]], [[11, 10, 3]]).status, 'PASS');
  assert.strictEqual(trade([2026, 12, 5], [[12, 26, -1]], [[12, 10, -9]]).status, 'FAIL');
  assert.strictEqual(trade([2026, 12, 5], [[12, 27, -1]], [[12, 10, -9]]).status, 'PASS');
  assert.match(says(trade([2026, 12, 5], [[12, 26, -1]], [[12, 10, -9]])), /Christmas.*above 0/);
  // both on one line: 22 Dec −3 has no worse added day, though the 24th is fine
  assert.strictEqual(trade([2026, 12, 5], [[12, 22, -3], [12, 24, 2]], [[12, 10, -3]]).status, 'FAIL');
});

// a day is in a holiday period when −1 for −1.. : as a normal day −2 against −1,−2 (−3) passes, day by day it doesn't
const inHoliday = (today, m, d) => trade(today, [[m, d, -2]], [[...(m === 6 ? [7, 15] : [6, 15]), -1], [...(m === 6 ? [7, 16] : [6, 16]), -2]]).status === 'FAIL';

test('holiday periods: two days before to one day after, also over the year change', () => {
  const lists = [
    ["New Year's Day", [2026, 12, 20], [[12, 29], [12, 30], [12, 31], [1, 1], [1, 2], [1, 3]]],
    ['Super Bowl Sunday 14 Feb 2027', [2027, 1, 20], [[2, 11], [2, 12], [2, 13], [2, 14], [2, 15], [2, 16]]],
    ['Memorial Day 31 May 2027', [2027, 5, 5], [[5, 28], [5, 29], [5, 30], [5, 31], [6, 1], [6, 2]]],
    ['Independence Day', [2027, 6, 20], [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]]],
    ['Labor Day 6 Sep 2027', [2027, 8, 20], [[9, 3], [9, 4], [9, 5], [9, 6], [9, 7], [9, 8]]],
  ];
  for (const [name, today, days] of lists) {
    assert.deepStrictEqual(days.map(([m, d]) => inHoliday(today, m, d)), [false, true, true, true, true, false], name);
  }
  // Good Friday 26 March and Easter 28 March 2027 run into each other: 24 to 29 March
  assert.deepStrictEqual([23, 24, 25, 26, 27, 28, 29, 30].map((d) => inHoliday([2027, 3, 5], 3, d)), [false, true, true, true, true, true, true, false]);
  assert.deepStrictEqual([[1, 1], [1, 2], [1, 3]].map(([m, d]) => inHoliday([2027, 1, 1], m, d)), [true, true, false], 'seen in January');
  assert.deepStrictEqual([[6, 19], [10, 12], [11, 11]].map(([m, d]) => inHoliday([2027, m - 1, 20], m, d)), [false, false, false], 'other holidays are normal days');
});

test('a day without numbers: no verdict', () => {
  const a = app([2026, 11, 5]);
  const good = { date: '10NOV', dayNum: 10, month: 'NOV', reqd: 1, avail: 9, margin: 8 };
  for (const [map, marks] of [[{}, { '10NOV': 'drop' }], [{ '10NOV': good }, { '10NOV': 'drop', '12NOV': 'pick' }],
                              [{ '10NOV': { ...good, reqd: null, avail: 9, margin: null } }, { '10NOV': 'drop' }]]) {
    const r = a.rc.evaluateTripTrade(map, marks);
    assert.deepStrictEqual([r.status, r.shouldGoThrough], ['UNKNOWN', null]);
    assert.match(r.explanation, /no numbers/);
  }
});

test('on the page: seeded days have no numbers until they are typed in', () => {
  const a = app([2026, 11, 5]);
  a.rc.seedMonthPrompt('current');
  a.rc.setTradeAction('10NOV', 'drop');
  assert.match(a.html(), /NO VERDICT/);
  assert.doesNotMatch(a.html(), /WILL NOT GO THROUGH|SHOULD GO THROUGH/);
  a.rc.updateDayValue('current', '10NOV', 'avail', '5');
  assert.match(a.html(), /NO VERDICT/);
  a.rc.updateDayValue('current', '10NOV', 'reqd', '0');
  assert.match(a.html(), /SHOULD GO THROUGH/);
  a.rc.updateDayValue('current', '10NOV', 'reqd', '');
  assert.match(a.html(), /NO VERDICT/);
});

test('on the page: a year change inside one trade, and the drop that can be refused', () => {
  const a = app([2026, 12, 20]);
  a.paste('31DEC 9 12\n01JAN 9 12\n15JAN 9 1', 'next');
  a.rc.setTradeAction('01JAN', 'drop');
  assert.match(a.html(), /CAN BE REFUSED/);
  assert.match(a.html(), /New Year/);
});

test('saved by v2.0.32: seeded days (0 and 0, nothing imported) are days without numbers, an imported 0 / 0 stays', () => {
  const zero = (date) => ({ date, dayNum: +date.slice(0, 2), month: date.slice(2), reqd: 0, avail: 0, margin: 0 });
  const slot = (id, code, idx, days, meta) => ({ id, label: id, monthCode: code, idx, asOf: '', meta, days });
  const disk = { 'res_coverage.state': JSON.stringify({ activeTab: 'both', trades: { '10NOV': 'drop' }, period: 2026 * 12 + 10, gone: [],
    months: { current: slot('current', 'NOV', 2026 * 12 + 10, [zero('10NOV'), { ...zero('11NOV'), avail: 4, margin: 4 }], ''), next: slot('next', 'DEC', 2026 * 12 + 11, [zero('10DEC')], 'ATL') } }) };
  const a = app([2026, 11, 5], disk);
  const m = a.rc.getState().months;
  assert.deepStrictEqual([m.current.days[0].avail, m.current.days[1].margin, m.next.days[0].avail], [null, 4, 0]);
  assert.match(a.html(), /NO VERDICT/);
  a.rc.updateDayValue('current', '10NOV', 'avail', '0'); a.rc.updateDayValue('current', '10NOV', 'reqd', '0');
  assert.strictEqual(app([2026, 11, 5], disk).rc.getState().months.current.days[0].avail, 0);       // typed zeros stay after a reload
});
