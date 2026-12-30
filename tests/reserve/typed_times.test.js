'use strict';

// Reserve: times typed in Your Category, Pay and RAW. Read right, or refused with a mark at the field and no result.

const test = require('node:test');
const assert = require('node:assert');
const { open } = require('./reserve_page.js');

const NOV = { bidPeriodStart: '2026-11-01', bidPeriodEnd: '2026-11-30', bidPeriodDays: 30, categoryALV: '76:00', resGuarantee: '74:00', resRule: '3-99-5' };
const at = (tab, o) => { const p = open({ ...NOV, ...o }); p.tab(tab); return p; };

test('Pay: carry-in, rates and ALV with a dot are hours and minutes', () => {
  const p = at('pay');
  for (const [typed, shown] of [['.45', '0:45'], ['.05', '0:05'], ['530', '5:30'], ['5.30', '5:30'], ['80', '80:00']]) {
    p.type('pay-carryin', typed);
    assert.strictEqual(p.el('pay-carryin').value, shown, typed);
  }
  p.type('pay-other1-days', '2'); p.type('pay-other1-rate', '.45');
  assert.match(p.shown('pay-results'), /Other 1 \(2d\) 0:45 \+1:30/);
  assert.deepStrictEqual(p.marked(), []);
});

test('Pay: a time that can\'t be read is left as typed, marked, and there is no result', () => {
  for (const id of ['pay-alv', 'pay-other1-rate', 'pay-other2-rate', 'pay-override-rate', 'pay-carryin']) for (const v of ['5.75', '5:90', 'x']) {
    const p = at('pay');
    assert.match(p.shown('pay-results'), /Final Total/);
    p.type(id, v);
    assert.deepStrictEqual([p.el(id).value, p.marked()], [v, [id]]);
    assert.doesNotMatch(p.shown('pay-results'), /Total/, id + ' ' + v);
    assert.match(p.shown('pay-results'), /can't be read/);
    p.type(id, '76:00');
    assert.deepStrictEqual(p.marked(), []);
    assert.match(p.shown('pay-results'), /Final Total/);
  }
});

test('Pay: days without a rate give no result, not 0:00 or 1:25', () => {
  for (const [days, rate] of [['pay-other1-days', 'pay-other1-rate'], ['pay-other2-days', 'pay-other2-rate'], ['pay-override-days', 'pay-override-rate']]) {
    const p = at('pay');
    p.type(rate, ''); p.type(days, '2');
    assert.deepStrictEqual(p.marked(), [rate]);
    assert.doesNotMatch(p.shown('pay-results'), /Total/);
    p.type(days, '0');
    assert.match(p.shown('pay-results'), /Final Total/);
  }
});

test('Pay and RAW: days that are no whole number from 0 to 31 give no result', () => {
  for (const v of ['-2', '2.5', '40']) {
    const p = at('pay');
    p.type('pay-vac', v);
    assert.deepStrictEqual(p.marked(), ['pay-vac'], v);
    assert.doesNotMatch(p.shown('pay-results'), /Total/);
    p.tab('raw'); p.type('rr-b2', v);
    assert.deepStrictEqual(p.marked(), ['rr-b2'], v);
    assert.doesNotMatch(p.shown('rr-result'), /RAW Score/);
  }
});

test('RAW: C and A1 the same way; an emptied group limit is not the old one', () => {
  const p = at('raw');
  assert.match(p.shown('rr-result'), /RAW Score/);
  for (const id of ['rr-guarantee', 'rr-a1']) {
    p.type(id, '5.75');
    assert.deepStrictEqual(p.marked(), [id]);
    assert.doesNotMatch(p.shown('rr-result'), /RAW Score/);
    p.type(id, '74.30');
    assert.strictEqual(p.el(id).value, '74:30');
    assert.match(p.shown('rr-result'), /RAW Score/);
  }
  p.type('rr-grp1', '');
  assert.deepStrictEqual(p.marked(), ['rr-grp1']);
  assert.doesNotMatch(p.shown('rr-result'), /Group/);
});

test('Your Category: guarantee and ALV', () => {
  const p = open({ ...NOV });
  p.type('rc-guar', '75.30');                         // the 75:00 bracket, and the minutes are not lost
  assert.deepStrictEqual([p.state.resGuarantee, p.reserve.calcReserveStructure(p.state).guarDec], ['75:30', 75.5]);
  p.type('rc-guar', '75:90');
  assert.deepStrictEqual(p.marked(), ['rc-guar']);
  assert.strictEqual(p.reserve.calcReserveStructure(p.state), null);
  assert.strictEqual(p.reserve.state.calc, null);       // the X-Day Sim has no old one either
  assert.match(p.shown('res-structure-body'), /guarantee can't be read/);
  p.type('rc-guar', '74:00');
  p.type('rc-alv', '7730');
  assert.deepStrictEqual([p.state.categoryALV, p.state.resGuarantee, p.marked()], ['77:30', '75:30', []]);
  assert.strictEqual(p.reserve.deriveGuaranteeFromALV('76:90'), null);
});

test('bid period dates changed by hand count at once, in every tab', () => {
  const p = open({ ...NOV });
  p.type('rc-bp-end', '2026-12-01');
  assert.strictEqual(p.reserve.bidPeriodDays(p.state), 31);
  assert.match(p.shown('res-structure-body'), /31 days/);
  p.tab('raw');
  p.type('rr-b2', '1');
  assert.match(p.shown('rr-math'), /\/ 31\)/);
});
