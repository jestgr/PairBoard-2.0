'use strict';

// Reserve: a guarantee outside 72:00–80:00 and more absent days than days can't be; the same guarantee in every tab.

const test = require('node:test');
const assert = require('node:assert');
const { open } = require('./reserve_page.js');

const NOV = { bidPeriodStart: '2026-11-01', bidPeriodEnd: '2026-11-30', bidPeriodDays: 30, resRule: '3-99-5' };

test('guarantee from ALV: 2 hours less, 72:00 at least, 80:00 at most, the same in every tab', () => {
  for (const [alv, guar] of [['70:00', '72:00'], ['74:00', '72:00'], ['76:30', '74:30'], ['82:00', '80:00'], ['82:01', '80:00'], ['84:00', '80:00'], ['90:00', '80:00']]) {
    const p = open({ ...NOV });
    p.type('rc-alv', alv);
    assert.strictEqual(p.reserve.deriveGuaranteeFromALV(alv), guar);
    assert.deepStrictEqual([p.el('rc-guar').value, p.state.resGuarantee], [guar, guar], alv);
    assert.strictEqual(p.reserve.calcReserveStructure(p.state).guarDec * 60, +guar.slice(0, 2) * 60 + +guar.slice(3));
    p.tab('pay'); assert.match(p.shown('pay-results'), new RegExp('Unadj. Guarantee ' + guar));
    p.tab('raw'); assert.strictEqual(p.el('rr-guarantee').value, guar);
  }
});

test('a guarantee saved by an older version from an ALV over 82:00 is corrected', () => {
  const p = open({ ...NOV, categoryALV: '84:00', resGuarantee: '82:00' });
  assert.strictEqual(p.el('rc-guar').value, '80:00');
  assert.strictEqual(p.reserve.calcReserveStructure(p.state).guarDec, 80);
});

test('a typed guarantee outside 72:00–80:00: no result, and it says why', () => {
  for (const v of ['71:59', '80:01', '82:00']) {
    const p = open({ ...NOV, resGuarantee: '74:00' });
    p.type('rc-guar', v);
    assert.strictEqual(p.reserve.calcReserveStructure(p.state), null, v);
    assert.match(p.shown('res-structure-body'), /72:00.*80:00/);
    p.tab('sim'); assert.match(p.shown('res-body'), /72:00.*80:00/);
    p.tab('raw'); p.type('rr-oncall', '17');
    assert.doesNotMatch(p.shown('rr-result'), /RAW Score/);
    p.type('rr-guarantee', '80:00'); assert.match(p.shown('rr-result'), /RAW Score/);
    p.type('rr-guarantee', v); assert.match(p.shown('rr-result'), /72:00.*80:00/);
  }
});

test('more absent days than days in the period: refused in Structure, the simulator and Pay', () => {
  const at = (inputs) => { const p = open({ ...NOV, categoryALV: '76:00', resGuarantee: '74:00' }); Object.assign(p.reserve.state.inputs, inputs); return p; };
  for (const inputs of [{ vac: 31 }, { vac: 28, cq: 3 }, { leave: 20, other: 11 }, { alp: 28, qual: 3 }]) {
    const p = at(inputs);
    p.tab('structure'); assert.match(p.shown('res-structure-body'), /31 absent days.*30 days/);
    assert.strictEqual(p.reserve.calcReserveStructure(p.state), null);
    p.tab('sim'); assert.match(p.shown('res-body'), /31 absent days.*30 days/);
    p.tab('pay'); assert.match(p.shown('pay-results'), /31 absent days.*30 days/);
    assert.doesNotMatch(p.shown('pay-results'), /Total|-\d+:\d\d/);
    p.tab('raw'); assert.match(p.shown('rr-result'), /31 absent days.*30 days/);
  }
  const all = at({ vac: 30 });                          // the whole period is possible
  assert.strictEqual(all.reserve.calcReserveStructure(all.state).onCallDays, 0);
  all.tab('pay'); assert.match(all.shown('pay-results'), /C27 Adj\. Guarantee 0:00/);
  const typed = at({}); typed.tab('pay'); typed.type('pay-vac', '20'); typed.type('pay-parental', '11');
  assert.match(typed.shown('pay-results'), /31 absent days/);
  const raw = at({}); raw.tab('raw'); raw.type('rr-a2', '31');
  assert.match(raw.shown('rr-result'), /31 absent days/);
});
