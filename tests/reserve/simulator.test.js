'use strict';

// X-Day Simulator: the rule A-B-C (A: fewest work days in a row, B: most in a row, C: most X-day blocks) and the
// PBS handbook's examples. R on call, X X-day, V vacation, C CQ, T carry-in trip, P PTP / PVPP, L ALP.

const test = require('node:test');
const assert = require('node:assert');
const { open } = require('./reserve_page.js');

const TYPE = { X: 'xday', V: 'vac', C: 'cq', T: 'carry', P: 'pre', L: 'alp', Q: 'qual' };
function check(rule, days, before) {
  const p = open({ bidPeriodStart: '2026-12-01', bidPeriodDays: days.length, resGuarantee: '74:00', resRule: rule });
  [...days].forEach((c, i) => { if (c !== 'R') p.reserve.state.days[TYPE[c]].add('2026-12-' + String(i + 1).padStart(2, '0')); });
  if (before !== undefined) p.reserve.state.before = before;
  return p.reserve.validateReserveRules(p.state);
}
const passes = (rule, days, before) => assert.deepStrictEqual([...check(rule, days, before).errors], [], rule + ' ' + days);
const fails = (rule, days, re, before) => { const v = check(rule, days, before); assert.strictEqual(v.ok, false, rule + ' ' + days); assert.match(v.errors.join('\n'), re); v.errors.forEach((e) => { assert.match(e, /Dec \d/, e); assert.match(e, new RegExp('rule ' + rule.replace(/\//g, '-')), e); }); return v; };

test('B is the longest run of work days, not the total', () => {
  passes('3/4/2', 'RRRXRRR');
  fails('3/4/2', 'RRRRRXRRR', /Dec 1–5.*5 work days in a row.*at most 4/);
  passes('3/4/9', 'RRRXRRRXRRRXRRR');
  fails('3/4/2', 'XCCRRRXRRR', /Dec 2–6/);                                  // CQ is a day on too
});

test('the month before', () => {
  passes('3/99/3', 'RXRRR', 2);
  fails('3/99/3', 'RXRRR', /Dec 1 .*2 work days in a row.*at least 3/, 1);
  fails('3/99/3', 'RXRRR', /1 work day in a row/, 0);
  const unknown = check('3/99/3', 'RXRRR');
  assert.strictEqual(unknown.ok, true);
  assert.match(unknown.notes.join(), /first run.*Dec 1.*can't be judged/);
  assert.deepStrictEqual([...check('3/99/3', 'RRRXRRR').notes], []);        // long enough whatever came before
  assert.deepStrictEqual([...check('3/99/3', 'XRRRXRRR').notes], []);
  fails('3/4/3', 'RRRXRRR', /Dec 1–3.*5 work days in a row.*at most 4/, 2);
  passes('3/4/3', 'RRRXRRR', 1);
  assert.match(check('3/4/3', 'RRRXRRR').notes.join(), /can't be judged/);
});

test('a short run at the end of the period is allowed', () => { passes('3/99/3', 'RRRXRR', 0); passes('3/99/3', 'RRRXR', 0); });

test('X-day blocks: with the absence they touch, on one or both sides', () => {
  passes('3/99/1', 'RRRXVVXRRR');
  passes('3/99/1', 'RRRXVVRRR'); passes('3/99/1', 'RRRVVXRRR');
  passes('3/99/1', 'RRRVVRRRXRRR');                                         // an absence without X-days is no block
  passes('3/99/1', 'RRRXPRRR'); passes('3/99/1', 'RRRXLXRRR');
  fails('3/99/1', 'RRRXRRRXRRR', /Dec 4, Dec 8.*at most 1 X-day block/);
  fails('3/99/1', 'XRRRX', /Dec 1, Dec 5/);                                 // at the start and the end of the month too
  fails('3/99/1', 'RRRXCXRRR', /at most 1/);                                // CQ is work: it doesn't join
  passes('3/99/2', 'XRRRX');
});

test('CQ and a carry-in trip may stand alone; on-call days attached to them fill the minimum together', () => {
  passes('4/99/3', 'XCCXRRRR');
  fails('4/99/3', 'XCCRXRRRR', /Dec 2–4.*3 work days in a row.*at least 4/);
  passes('4/99/3', 'XCCRRXRRRR');
  passes('4/99/3', 'TTXRRRR', 0); passes('4/99/3', 'TTXRRRR', 1);
  fails('4/99/3', 'TTRXRRRR', /Dec 1–3/, 0);
  passes('4/99/3', 'TTRXRRRR', 1);
  passes('4/99/3', 'XRRRR', 1);                                             // on-call days before the 1st alone
  passes('4/99/3', 'XQQXRRRR');
});

test('pre-awards: training is work, the others are absences', () => {
  const run = (type) => { const p = open({ bidPeriodStart: '2026-12-01', bidPeriodDays: 8, resGuarantee: '74:00', resRule: '3/99/1', preAwards: new Map([['2026-12-05', type]]) });
    ['04', '06'].forEach((d) => p.reserve.state.days.xday.add('2026-12-' + d)); return p.reserve.validateReserveRules(p.state).ok; };
  assert.deepStrictEqual(['VACATION', 'SICK', 'MIL', 'OTHER', 'ALP', 'TRAINING'].map(run), [true, true, true, true, true, false]);
});

const NOV = { bidPeriodStart: '2026-11-01', bidPeriodEnd: '2026-11-30', bidPeriodDays: 30, resGuarantee: '73:00', resRule: '3-99-5' };

test('carry-in days come off the on-call days; PTP and PVPP each use one X-day', () => {
  const at = (inputs) => { const p = open({ ...NOV }); Object.assign(p.reserve.state.inputs, inputs); const c = p.reserve.calcReserveStructure(p.state); return c && [c.xdays, c.allow.xday, c.onCallDays]; };
  assert.deepStrictEqual(at({}), [13, 13, 17]);
  assert.deepStrictEqual(at({ carry: 2 }), [13, 13, 15]);
  assert.deepStrictEqual(at({ carry: 2, cq: 3 }), [13, 13, 12]);
  assert.deepStrictEqual(at({ pre: 2 }), [13, 11, 17]);
  assert.strictEqual(at({ pre: 14 }), null);
  assert.strictEqual(at({ carry: 3, vac: 28 }), null);
});

test('on the screen: work days before the period, unknown until typed', () => {
  const p = open({ ...NOV }); p.tab('sim');
  p.reserve.state.days.xday.add('2026-11-02'); p.tab('sim');
  assert.strictEqual(p.el('sim-before').value, '');
  assert.match(p.shown('sim-rules'), /can't be judged/);
  assert.doesNotMatch(p.shown('sim-rules'), /All rules satisfied/);
  p.type('sim-before', '2');
  assert.match(p.shown('sim-rules'), /All rules satisfied/);
  p.type('sim-before', '1');
  assert.match(p.shown('sim-rules'), /Nov 1 .*rule 3-99-5/);
  for (const bad of ['-1', '1.5', 'x']) { p.type('sim-before', bad); assert.deepStrictEqual(p.marked(), ['sim-before']); assert.match(p.shown('sim-rules'), /can't be read/); assert.doesNotMatch(p.shown('sim-rules'), /All rules satisfied/); }
  p.type('sim-before', ''); assert.deepStrictEqual(p.marked(), []); assert.match(p.shown('sim-rules'), /can't be judged/);
});
