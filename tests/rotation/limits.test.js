'use strict';

// What the rotation view needs from the reader: both duty limits, which days a warning is about, times over a clock
// change, the parts of the credit.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./rotation_page.js');
const { BAR, FLOWN, FULL_AB, PLANNED } = require('./trips.js');

const c = load();
const limits = (r) => plain(r.days.map((d) => [d.fdp, d.fdpSched, d.fdpAbs]));

test('the duty line: FDP, scheduled max and absolute max, pasted and from a screenshot', () => {
  const want = [[651, 750, 900], [409, 750, 900]];
  assert.deepStrictEqual(limits(c.one(FLOWN)), want);
  assert.deepStrictEqual(limits(c.one(FLOWN.replace(/ +/g, ' '))), want);
  assert.deepStrictEqual(limits(c.one(BAR + '\n' + FLOWN, { ocr: true })), want);
  assert.deepStrictEqual(limits(c.one(FLOWN.replace('10.51/12.30/15.00', '1O.51/12.3O/I5.00'), { ocr: true })), want);
});

test('without the duty line there are no limits: nothing is worked out', () => {
  const r = c.one(FLOWN.replace(/.*10\.51\/12\.30\/15\.00\n/, ''));
  assert.deepStrictEqual(limits(r)[0], [null, null, null]);
});

test('POS-AB with other limits for the second seat: both are kept', () => {
  const d = c.one(FULL_AB).days[0];
  assert.deepStrictEqual(plain([d.fdpSched, d.fdpAbs, d.limits]), [750, 900, [{ sched: 750, abs: 900, seat: 'A' }, { sched: 690, abs: 840, seat: 'B' }]]);
});

test('a screenshot with limits that can\'t be right is not "read completely"', () => {
  for (const wrong of ['10.51/72.30/15.00', '10.51/12.30/11.00']) {
    const r = c.one(FLOWN.replace('10.51/12.30/15.00', wrong), { ocr: true });
    assert.strictEqual(r.complete, false, wrong);
    assert.match(r.checks.filter((x) => x.state === 'bad').map((x) => x.text).join(), /Day 1.*limits/);
  }
});

test('the days a warning is about', () => {
  const days = (text, o) => plain(c.RC.daysToCheck(c.one(text, o)));
  assert.deepStrictEqual(days(FLOWN), []);
  assert.deepStrictEqual(days(FLOWN.replace('1904  SAV 1420', '1904  SAV 1421')), [1]);
  assert.deepStrictEqual(days(FLOWN.replace('SAV  15.58', '  7x7~ ???\nSAV  15.58')), [0]);
  assert.deepStrictEqual(days(FLOWN.replace(/7\.18TBL/g, '7.19TBL')), [], 'a sum of the whole trip is no day\'s');
});

test('a night in which the clocks change: block and duty still fit', () => {
  // 14 Mar 2027, 02:00 → 03:00. Report 23:30 the evening before, out 00:30 EST, in 05:40 EDT = 4:10 block
  const spring = `   NYC   PILOT 73N         *** ROTATION OPER
9002     POS-A        EFFECTIVE MAR14          CHECK IN AT 23.30
  14  1901  JFK 0030 MIA.0540   4.10
                                4.10BL
                PWA  FDP/SKD MAX/ACT MAX       5.10/ 9.00/11.00
REGULAR-  5.15TL   4.10TBL  0.00TBMU  0.00TDHD  0.00TDMU
TAFB   5.40EX`;
  const today = new Date(2027, 2, 10);
  const r = c.one(spring, { today });
  assert.deepStrictEqual(plain(r.checks.filter((x) => x.state === 'bad').map((x) => x.text)), []);
  const l = r.days[0].legs[0];
  assert.deepStrictEqual([l.elapsed, l.arrAbs - l.depAbs, l.depAbs - c.RC.reportAbs(r.days[0])], [250, 250, 60]);
  // 7 Nov 2027, 02:00 → 01:00: out 23:30 on the 6th, in 04:00 = 5:30
  const autumn = spring.replace('MAR14', 'NOV06').replace('CHECK IN AT 23.30', 'CHECK IN AT 22.30').replace(' 14  1901  JFK 0030 MIA.0540   4.10', '  6  1901  JFK 2330 MIA.0400   5.30')
    .replace(/4\.10(BL|TBL)/g, '5.30$1').replace(' 5.10/', ' 6.30/').replace('5.40EX', '7.00EX');
  const a = c.one(autumn, { today: new Date(2027, 10, 1) });
  assert.deepStrictEqual(plain(a.checks.filter((x) => x.state === 'bad').map((x) => x.text)), []);
});

test('the parts of the credit: the flying plus the line above REGULAR, only when they add up to TL exactly', () => {
  const p = plain(c.RC.creditParts(c.one(FLOWN)));
  assert.strictEqual(p.exact, true);
  assert.deepStrictEqual(p.parts.map((x) => [x.key, x.mins]), [['TBL', 438], ['MU', 46], ['TDHD', 114], ['ADG', 32]]);
  assert.strictEqual(p.parts.reduce((n, x) => n + x.mins, 0), p.tl);
  assert.deepStrictEqual(p.others.map((x) => [x.key, x.mins]), [['SIT', 20], ['EDP', 93]], 'in the text, not in TL');
  // the totals under REGULAR have the same codes, but are other ways to work out the pay
  const totals = FLOWN.replace(/0\.00TDC  0\.00DPM  0\.00DPA  0\.00TRP  0\.32ADG/g, '10.00TDC  9.12DPM  0.00DPA  10.13TRP 10.30ADG');
  assert.notStrictEqual(totals, FLOWN);
  assert.deepStrictEqual(plain(c.RC.creditParts(c.one(totals))), p);
  assert.strictEqual(c.RC.creditParts(c.one(FLOWN.replace(/10\.30TL/g, '10.31TL'))).exact, false, 'one minute more is no fit');
  assert.strictEqual(c.RC.creditParts(c.one(FLOWN.replace(/10\.30TL/g, '12.23TL'))).exact, false, 'SIT and EDP are no parts of the credit');
  assert.strictEqual(c.RC.creditParts(c.one(FLOWN.replace(/7\.18TBL/g, ''))).exact, false);
  assert.strictEqual(c.RC.creditParts(c.one(FLOWN.replace(/.*MCD.*\n/, ''))).exact, false, 'without the line above');
});

test('one form for both sides carries duty, limits and what to check', () => {
  const t = c.RC.fromText(c.one(FLOWN.replace('1904  SAV 1420', '1904  SAV 1421')));
  assert.deepStrictEqual(plain(t.days.map((d) => [d.fdp, d.fdpSched, d.fdpAbs, d.bl, d.check])), [[651, 750, 900, 239, false], [409, 750, 900, 199, true]]);
  const p = c.RC.fromPackage(c.pack(PLANNED).trips[0], '2026-12-01');
  assert.ok(p.days.every((d) => d.fdpSched == null), 'the package\'s FDP/MAX isn\'t used: its meaning isn\'t certain');
});
