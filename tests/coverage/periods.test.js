'use strict';

// The one bid period function: printed dates of the device's packages first, then the table, as the contract has it.

const test = require('node:test');
const assert = require('node:assert');
const { load } = require('../rotation/rotation_page.js');

const DEC = 2026 * 12 + 11, JAN = DEC + 1;
const key = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
const run = (c, i) => { const p = c.BidPeriods.run(i); return key(p.start) + ' ' + key(p.end); };

const NEW = { JAN: ['1-1', '1-30'], FEB: ['1-31', '3-1'], MAR: ['3-2', '3-31'], APR: ['4-1', '5-1'], MAY: ['5-2', '6-1'], JUN: ['6-2', '7-1'],
  JUL: ['7-2', '7-31'], AUG: ['8-1', '8-30'], SEP: ['8-31', '9-30'], OCT: ['10-1', '10-31'], NOV: ['11-1', '11-30'], DEC: ['12-1', '12-31'] };
const MON = Object.keys(NEW);
// what v2.0.32 and earlier had, and saved for a package without printed dates (-1 / +0: the year of the start)
const OLD = { JAN: ['-12-31', '-01-30', -1], FEB: ['-01-31', '-03-01'], MAR: ['-03-02', '-03-31'], APR: ['-04-01', '-04-30'], MAY: ['-05-01', '-05-30'], JUN: ['-05-31', '-06-29'],
  JUL: ['-06-30', '-07-30'], AUG: ['-07-31', '-08-30'], SEP: ['-08-31', '-09-30'], OCT: ['-10-01', '-10-30'], NOV: ['-10-31', '-11-29'], DEC: ['-11-30', '-12-30'] };
const oldDates = (m, y) => [(y + (OLD[m][2] || 0)) + OLD[m][0], y + OLD[m][1]];
const index = (m, y) => y * 12 + MON.indexOf(m);
const table = (m, y) => NEW[m].map((d) => y + '-' + d).join(' ');

test('the table of the contract, every month of 2026 to 2028', () => {
  const c = load();
  c.BidPeriods.learn([]);
  for (const y of [2026, 2027, 2028]) for (const m of MON) assert.strictEqual(run(c, index(m, y)), table(m, y));
  const on = (y, m, d) => c.BidPeriods.of(new Date(y, m - 1, d));
  assert.deepStrictEqual([on(2026, 12, 31), on(2027, 1, 1), on(2027, 1, 31), on(2027, 5, 1), on(2027, 5, 2), on(2027, 7, 1), on(2027, 8, 31)],
    [DEC, JAN, JAN + 1, index('APR', 2027), index('MAY', 2027), index('JUN', 2027), index('SEP', 2027)]);
});

test('printed dates come before the table, and the months beside them follow', () => {
  const c = load();
  c.BidPeriods.learn([{ start: '2027-03-02', end: '2027-04-01' }]);
  assert.strictEqual(run(c, index('MAR', 2027)), '2027-3-2 2027-4-1');
  assert.strictEqual(run(c, index('APR', 2027)), '2027-4-2 2027-5-1');
  c.BidPeriods.learn([]);                              // the packages were deleted
  assert.strictEqual(run(c, index('MAR', 2027)), table('MAR', 2027));
});

test('saved dates that came from the old table are ignored, all months; printed ones are believed', () => {
  for (const y of [2026, 2027, 2028]) for (const m of MON) {
    const [start, end] = oldDates(m, y), same = ['FEB', 'MAR', 'SEP'].includes(m);
    const c = load({ now: y + '-' + String(MON.indexOf(m) + 1).padStart(2, '0') + '-15T12:00:00' });
    c.BidPeriods.learn([{ start, end }]);
    assert.strictEqual(run(c, index(m, y)), table(m, y), m + ' ' + y);
    assert.strictEqual(c.BidPeriods.outdated(start, end), !same, m);
    const meta = c.packageMeta({ bidMonth: m, bidPeriodStart: start, bidPeriodEnd: end });
    assert.strictEqual(key(meta.start) + ' ' + key(meta.end), table(m, y), m + ' ' + y);
    // a package that prints just these dates (changed by agreement), imported from v2.0.33 on
    assert.strictEqual(c.BidPeriods.outdated(start, end, true), false);
    c.BidPeriods.learn([{ start, end, printed: true }]);
    assert.strictEqual(run(c, index(m, y)), [start, end].map((d) => d.replace(/-0/g, '-')).join(' '));
    assert.strictEqual(key(c.packageMeta({ bidMonth: m, bidPeriodStart: start, bidPeriodEnd: end, bidPeriodPrinted: true }).start), start.replace(/-0/g, '-'));
  }
  assert.strictEqual(load().BidPeriods.outdated('2026-10-31', '2026-11-30'), true, 'November as v2.0.32 had it, before the printed December');
});

test('the importer marks printed dates; dates from the table have no mark', () => {
  const { html } = require('../rotation/rotation_page.js'), vm = require('node:vm');
  const a = html.indexOf('function parseBidPeriod('), src = html.slice(a, html.indexOf('// MONTHLY TIMELINE PARSING (page 2)', a));
  const box = { window: { _pbBidPeriods: load().BidPeriods } };
  vm.runInNewContext(src, box);
  const printedOne = box.parseBidPeriod('NOVEMBER 2026 Bid Period: 11/01/2026 - 11/30/2026', 'NOV', 2026), none = box.parseBidPeriod('', 'NOV', 2026);
  assert.deepStrictEqual([printedOne.start, printedOne.end, printedOne.printed], ['2026-11-01', '2026-11-30', true]);
  assert.deepStrictEqual([none.start, none.end, !!none.printed], ['2026-11-01', '2026-11-30', false]);
});

test('loading drops outdated dates, so trips and Deadlines get the right days', () => {
  const vm = require('node:vm');
  const { grab } = require('../rotation/rotation_page.js');
  for (const [m, first, last, days] of [['DEC', '2026-12-01', '2026-12-31', 31], ['NOV', '2026-11-01', '2026-11-30', 30], ['APR', '2026-04-01', '2026-05-01', 31]]) {
    const [bidPeriodStart, bidPeriodEnd] = oldDates(m, 2026);
    const c = load({ state: { bidMonth: m, bidPeriodStart, bidPeriodEnd, bidPeriodDays: 30, pairings: [{ effectiveStart: 'x 2026' }] } });
    vm.runInContext(grab('ensureBidPeriod'), c);
    c.ensureBidPeriod();
    assert.deepStrictEqual([c.appState.bidPeriodStart, c.appState.bidPeriodEnd, c.appState.bidPeriodDays], [first, last, days]);
    Object.assign(c.appState, { bidPeriodStart, bidPeriodEnd, bidPeriodPrinted: true });
    c.ensureBidPeriod();
    assert.strictEqual(c.appState.bidPeriodStart, bidPeriodStart);
  }
});
