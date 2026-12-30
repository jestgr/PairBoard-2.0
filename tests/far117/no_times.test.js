'use strict';

// A flight line without times is still a leg: it counts in the segments, and it is said. Made-up duties.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const type = (p, id, v, ev = 'input') => { const e = p.el(id); e.value = v; e.fire(ev); };
const fill = (p, id, v) => type(p, id, v, 'change');
const ONE = 'DL9001 : ATL-MCO\nDep- 0900 24DEC  Arr- 1030 24DEC  Blk- 1:30\n', LAST = 'DL9003 : LGA-ATL\nDep- 1500 24DEC  Arr- 1630 24DEC  Blk- 1:30\n';
const trip = (middle) => 'Rpt- 0800 24DEC\n' + ONE + middle + '\n' + LAST;
const pasted = (t) => { const p = openPage(null, NOW); p.paste(t); return p; };
const SAY = /DL9002 MCO–LGA: no times read\. Check it or take it out\./;
const leg = (p) => p.whole().split('Imported legs')[1].split('id="f117-clear-legs"')[0];
const at = (z) => { const m = (z - 300 + 2880) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

test('3 legs, the middle one without times: 3 segments, 13:00; said by the result and on the leg', () => {
  for (const m of ['DL9002 : MCO-LGA', 'DL9002: MCOLGA', '&) DL9002 MCO-LGA', 'DL 9002 MCO LGA', 'DL9OO2 : MCO–LGA', 'DL9002 : MCO-LGA\nDep-  Arr-  Blk-']) {
    const p = pasted(trip(m));
    assert.deepStrictEqual([p.saved().legs.length, p.saved().segments], [3, 3], m);
    assert.match(text(p.results()), /Max FDP 13:00/);
    assert.match(text(p.results()), SAY, m);
    assert.match(text(leg(p)), SAY);
    assert.match(text(p.whole()), /3 flights/);
  }
  assert.doesNotMatch(text(pasted(trip('DL9002 : MCO-LGA\nDep- 1200 24DEC  Arr- 1330 24DEC')).results()), /no times read/);
});

test('first or last without times, and all of them', () => {
  const say = (p, n) => assert.strictEqual((text(p.results()).match(/no times read/g) || []).length, n);
  const last = pasted('Rpt- 0800 24DEC\n' + ONE + 'DL9002 : MCO-LGA'); assert.strictEqual(last.saved().segments, 2); say(last, 1);
  const first = pasted('Rpt- 0800 24DEC\nDL9002 : MCO-LGA\n' + LAST); assert.deepStrictEqual([first.saved().segments, first.saved().depApt], [2, 'MCO']); say(first, 1);
  const all = pasted('Rpt- 0800 24DEC\nDL9001 : ATL-MCO\nDL9002 : MCO-LGA\nDL9003 : LGA-ATL'); assert.strictEqual(all.saved().segments, 3); say(all, 3);
});

test('not a flight, or the same flight twice: no leg', () => {
  for (const m of ['Hotel 123 Main St', 'TO 24 DEC', 'AT 45 STREET', 'RM 12 CREDIT', 'room 12 two-way', 'Ph 555 1234', 'M/U- 00:08', 'Eqp/Ship- 738/3758', 'Rls- 1830 24DEC', 'TRN 45 MIN HRS', 'DL9001 ATL-MCO', 'DL9003 : LGA-ATL']) {
    const p = pasted(trip(m));
    assert.deepStrictEqual([p.saved().legs.length, p.saved().segments], [2, 2], m);
    assert.doesNotMatch(text(p.results()), /no times read/, m);
  }
  assert.strictEqual(pasted('DL9001 ATL-MCO\nDL9003 LGA-ATL\nRpt- 0800 24DEC\n' + ONE + LAST).saved().legs.length, 2, 'a list above the details');
});

test('taken out with ✕: the limit follows', () => {
  const p = pasted(trip('DL9002 : MCO-LGA'));
  p.window._f117RemoveLeg(1);
  assert.strictEqual(p.saved().segments, 2);
  assert.match(text(p.results()), /Max FDP 14:00/);
  assert.doesNotMatch(text(p.results()) + text(leg(p)), /no times read/);
});

test('times filled in: said no more, the leg has its block; a time that can\'t be read is marked', () => {
  const p = pasted(trip('DL9002 : MCO-LGA'));
  type(p, 'f117-latt-leg', '1', 'change');
  assert.match(text(p.lattCard()), /MCO–LGA has no block time/);
  assert.doesNotMatch(text(p.lattCard()), /Latest (Pushback|Acceptable)/);
  fill(p, 'f117-leg-dep-1', '1200');
  assert.match(text(p.results()), /DL9002 MCO–LGA: no landing time\. Check it or take it out\./);
  fill(p, 'f117-leg-arr-1', '12x');
  assert.match(text(p.results()), /no landing time/);
  assert.strictEqual(p.saved().legs[1].arrLocal, null);
  fill(p, 'f117-leg-arr-1', '14:10');
  assert.doesNotMatch(text(p.results()), /no (landing time|times)/);
  assert.match(text(p.results()), /Total block 05:10/);
  assert.strictEqual(p.el('f117-latt-block').value, '2:10');
  assert.strictEqual(at(p.latt().PUSH_Z), '18:50');
  const again = openPage(p.saved(), NOW);
  assert.match(again.whole(), /id="f117-leg-arr-1"[^>]*value="14:10"/, 'kept, and still to correct, after a reload');
  assert.strictEqual(at(again.latt().PUSH_Z), '18:50');
  p.paste(trip('DL9002 : MCO-LGA'));
  assert.match(text(p.results()), SAY);
});

test('that leg for LATT: a typed block, or flight time and taxi in', () => {
  const p = pasted(trip('DL9002 : MCO-LGA'));
  type(p, 'f117-latt-leg', '1', 'change');
  type(p, 'f117-latt-block', '2:00'); assert.strictEqual(at(p.latt().PUSH_Z), '19:00');
  type(p, 'f117-latt-leg', '0', 'change'); assert.strictEqual(at(p.latt().PUSH_Z), '19:30');
  type(p, 'f117-latt-leg', '1', 'change');
  type(p, 'f117-latt-flight', '1:35'); type(p, 'f117-latt-txin', '10'); assert.strictEqual(at(p.latt().LATT_Z), '19:15');
});

test('the block total isn\'t shown as if it were complete; no arrival is named that wasn\'t read', () => {
  const p = pasted(trip('DL9002 : MCO-LGA'));
  assert.match(text(p.results()), /Total block 03:00 \+ 1 leg without a block/);
  p.window._f117ToggleDH(2);
  assert.doesNotMatch(text(p.results()), /last operating leg arrival/);
});
