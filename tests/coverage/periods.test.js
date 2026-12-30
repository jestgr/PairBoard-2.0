'use strict';

// The one bid period function: printed dates of the device's packages first, then the table; December 2026 both ways.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('../rotation/rotation_page.js');

const DEC = 2026 * 12 + 11, JAN = DEC + 1;
const key = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
const run = (c, i) => { const p = c.BidPeriods.run(i); return key(p.start) + ' ' + key(p.end); };
const printed = [{ start: '2026-12-01', end: '2026-12-31' }];

for (const [name, list] of [['without a package', []], ['with a December package', printed]]) {
  test(name + ': December 2026 is the 1st to the 31st, January follows on the 1st', () => {
    const c = load();
    c.BidPeriods.learn(list);
    assert.deepStrictEqual([run(c, DEC - 1), run(c, DEC), run(c, JAN), run(c, JAN + 1)],
      ['2026-10-31 2026-11-30', '2026-12-1 2026-12-31', '2027-1-1 2027-1-30', '2027-1-31 2027-3-1']);
    const on = (y, m, d) => c.BidPeriods.of(new Date(y, m - 1, d));
    assert.deepStrictEqual([on(2026, 12, 30), on(2026, 12, 31), on(2027, 1, 1), on(2027, 1, 3), on(2027, 1, 4)], [DEC, DEC, JAN, JAN, JAN]);
  });
}

test('printed dates come before the table, and the next month starts the day after', () => {
  const c = load();
  c.BidPeriods.learn([{ start: '2027-03-02', end: '2027-04-01' }]);
  assert.strictEqual(run(c, 2027 * 12 + 2), '2027-3-2 2027-4-1');
  assert.strictEqual(run(c, 2027 * 12 + 3), '2027-4-2 2027-4-30');
  c.BidPeriods.learn([]);                              // the packages were deleted
  assert.strictEqual(run(c, 2027 * 12 + 2), '2027-3-2 2027-3-31');
});

test('a December saved by v2.0.31 without printed dates is not believed, and is put right', () => {
  const state = { bidMonth: 'DEC', bidPeriodStart: '2026-11-30', bidPeriodEnd: '2026-12-30', pairings: [] };
  const c = load({ state, now: '2027-01-02T12:00:00' });
  c.BidPeriods.learn([{ start: state.bidPeriodStart, end: state.bidPeriodEnd }]);
  assert.strictEqual(run(c, DEC), '2026-12-1 2026-12-31');
  const meta = c.packageMeta(plain(state));
  assert.deepStrictEqual([key(meta.start), key(meta.end)], ['2026-12-1', '2026-12-31']);
  const r = c.deriveBidPeriodFromMonth();              // no year anywhere: the December nearest to 2 January
  assert.deepStrictEqual([key(r.start), key(r.end), r.days], ['2026-12-1', '2026-12-31', 31]);
});

test('loading drops those outdated dates, so trips and Deadlines get the 31st', () => {
  const vm = require('node:vm');
  const { grab } = require('../rotation/rotation_page.js');
  const state = { bidMonth: 'DEC', bidPeriodStart: '2026-11-30', bidPeriodEnd: '2026-12-30', bidPeriodDays: 31, pairings: [{ effectiveStart: 'x 2026' }] };
  const c = load({ state });
  vm.runInContext(grab('ensureBidPeriod'), c);
  c.ensureBidPeriod();
  assert.deepStrictEqual([c.appState.bidPeriodStart, c.appState.bidPeriodEnd, c.appState.bidPeriodDays], ['2026-12-01', '2026-12-31', 31]);
});
