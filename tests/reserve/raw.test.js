'use strict';

// RAW score: absent days at the reserve guarantee, on-call days of a full month, rounded before the group.

const test = require('node:test');
const assert = require('node:assert');
const { open } = require('./reserve_page.js');

const NOV = { bidPeriodStart: '2026-11-01', bidPeriodEnd: '2026-11-30', bidPeriodDays: 30, categoryALV: '78:00', resGuarantee: '73:00', resRule: '3-99-5' };
const raw = (o, absent) => { const p = open({ ...NOV, ...o }); Object.assign(p.reserve.state.inputs, absent || {}); p.tab('raw'); return p; };
const score = (p) => p.shown('rr-result').match(/RAW Score (\d+) Group (\d)/).slice(1).map(Number);

test('A: absent days count at the reserve guarantee, not the ALV', () => {
  const p = raw();
  p.type('rr-a2', '15');
  // 15 × 73 / 30 = 36.5 hours; 36.5 / 73 × 75 = 37.5 → 38
  assert.match(p.shown('rr-math'), /A2: \(15 × 73\.00 guarantee \/ 30\) = 36\.50/);
  assert.deepStrictEqual(score(p), [38, 1]);
  const other = raw({ categoryALV: '84:00' });
  other.type('rr-a2', '15');
  assert.deepStrictEqual(score(other), [38, 1]);
  p.type('rr-guarantee', '75:00');                     // the C on the screen is the one that counts
  assert.match(p.shown('rr-math'), /15 × 75\.00 guarantee/);
});

test('the label: unpaid absence, vacation and training, not qualification or distributed training', () => {
  const p = raw(), tip = p.el('res-body').innerHTML.match(/data-tip="([^"]*)"[^>]*>A2/)[1];
  assert.match(tip, /[Uu]npaid absence.*vacation.*training.*not qualification or distributed training/);
});

test('D and B2: on-call days of a full month, whatever the absences', () => {
  for (const absent of [{}, { vac: 7 }, { cq: 2, leave: 5 }, { qual: 16 }, { alp: 3 }]) {
    assert.strictEqual(raw({}, absent).el('rr-oncall').value, '17', JSON.stringify(absent));          // 30 − 13
    assert.strictEqual(raw({ extraXDay: true }, absent).el('rr-oncall').value, '16');
  }
  const p = raw({}, { vac: 7 });
  p.type('rr-b2', '15');
  assert.match(p.shown('rr-math'), /B2: \(15 × 17 \/ 30\) = 8\.50/);
  p.type('rr-oncall', '10');                           // the pilot can change it
  assert.match(p.shown('rr-math'), /B2: \(15 × 10 \/ 30\) = 5\.00/);
  const tip = p.el('res-body').innerHTML.match(/data-tip="([^"]*)"[^>]*>B2/)[1];
  assert.match(tip, /other than sick/);
});

test('rounded to a whole number before the group', () => {
  // D = 20: 16 days on = 80; 73:00 guarantee, credit 0:15 → 0.26 more
  const p = raw();
  p.type('rr-oncall', '20'); p.type('rr-b1-rot', '16'); p.type('rr-a1', '0:15');
  assert.match(p.shown('rr-math'), /= 80\.26 → 80/);
  assert.deepStrictEqual(score(p), [80, 1]);
  p.type('rr-a1', '0:30');                             // 80.51 → 81
  assert.deepStrictEqual(score(p), [81, 2]);
});
