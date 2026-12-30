'use strict';

// The latest pushback of a duty with several legs: always for one flight, with the planned times of the legs after it.
// Made-up duties, 24 December (ATL, MCO, LGA: UTC-5; MSP: UTC-6); expected times worked out by hand.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const type = (p, id, v, ev = 'input') => { const e = p.el(id); e.value = v; e.fire(ev); };
const choose = (p, i) => type(p, 'f117-latt-leg', String(i), 'change');
const leg = (a, b, dep, arr, blk) => `DL9001 : ${a}-${b}\n` + (dep ? `Dep- ${dep} 24DEC  ` : '') + (arr ? `Arr- ${arr} 24DEC  ` : '') + (blk ? `Blk- ${blk}` : '') + '\n';
const RPT = 'Rpt- 0800 24DEC\n';
const THREE = RPT + leg('ATL', 'MCO', '0900', '1030', '1:30') + leg('MCO', 'LGA', '1200', '1330', '1:30') + leg('LGA', 'ATL', '1500', '1630', '1:30');
const pasted = (t) => { const p = openPage(null, NOW); p.paste(t); return p; };
const before = (p) => { const r = p.latt(); return r.LLBI_Z - r.PUSH_Z; };       // minutes the pushback is before the limit
const box = (p) => p.whole().match(/id="f117-latt-block"[^>]*value="([^"]*)"/)[1];
const options = (p) => [...p.whole().matchAll(/<option value="(\d+)"( selected)?>([^<]*)</g)].map((m) => [m[1], !!m[2], m[3]]);
const none = (p, say) => { p.latt(); assert.match(text(p.lattCard()), say); assert.doesNotMatch(text(p.lattCard()), /Latest (Pushback|Acceptable)/); };

test('3 legs of 1:30, two stops of 1:30: 7:30, 4:30 and 1:30 before the limit; the last leg first', () => {
  const p = pasted(THREE);
  assert.deepStrictEqual(options(p), [['0', false, '1. ATL–MCO'], ['1', false, '2. MCO–LGA'], ['2', true, '3. LGA–ATL']]);
  assert.match(text(p.lattCard()), /Latest Pushback, LGA–ATL LLBI − 01:30 block/);          // at once after the paste
  assert.doesNotMatch(text(p.lattCard()), /ground times/);
  assert.strictEqual(before(p), 90);
  choose(p, 0);
  assert.match(text(p.lattCard()), /Latest Pushback, ATL–MCO LLBI − 07:30, with the planned ground times/);
  assert.strictEqual(before(p), 450);
  choose(p, 1);
  assert.strictEqual(before(p), 270);
  assert.match(text(p.lattCard()), /Latest Pushback, MCO–LGA/);
  type(p, 'f117-latt-txout', '20');
  const r = p.latt();
  assert.strictEqual(r.LATT_Z - r.PUSH_Z, 20);
  assert.match(text(p.lattCard()), /Latest Acceptable Takeoff, MCO–LGA/);
  assert.strictEqual(before(openPage(p.saved(), NOW)), 270, 'the choice is kept after a reload');
});

test('the block box holds the block of the chosen leg; a typed one counts only for that leg', () => {
  const p = pasted(THREE.replace('1200', '1145').replace('Blk- 1:30\nDL9001 : LGA', 'Blk- 1:45\nDL9001 : LGA'));
  assert.strictEqual(box(p), '1:30');
  choose(p, 1);
  assert.strictEqual(p.el('f117-latt-block').value, '1:45');
  type(p, 'f117-latt-block', '2:00');
  assert.strictEqual(before(p), 120 + 90 + 90);                     // typed + stop + last leg
  assert.strictEqual(box(openPage(p.saved(), NOW)), '2:00');
  choose(p, 2);
  assert.strictEqual(p.el('f117-latt-block').value, '1:30');
  assert.strictEqual(before(p), 90);
  type(p, 'f117-latt-block', '2:10');
  assert.strictEqual(before(p), 130);
  type(p, 'f117-latt-block', '');
  none(p, /Block time required/);
  choose(p, 0);
  assert.strictEqual(before(p), 450);
});

test('deadheads: a trailing one never counts, none can be chosen, one in between is in the planned times', () => {
  const p = pasted(THREE), dh = (i) => p.window._f117ToggleDH(i);
  dh(2);
  assert.deepStrictEqual(options(p).map((o) => o[0] + o[1]), ['0false', '1true']);
  assert.strictEqual(before(p), 90);
  choose(p, 0); assert.strictEqual(before(p), 270);
  dh(0);                                                            // the chosen leg becomes a deadhead: the last operating one
  assert.deepStrictEqual(options(p), []);                           // one operating leg: nothing to choose
  assert.strictEqual(before(p), 90);
  assert.match(text(p.lattCard()), /Latest Pushback, MCO–LGA/);
  dh(1); none(p, /only deadheads/);
  dh(0); dh(2); choose(p, 0); assert.strictEqual(before(p), 450);   // the middle leg is the deadhead
  type(p, 'f117-latt-block', '2:00'); dh(0);
  assert.strictEqual(before(p), 90, 'what was typed for a leg goes with it');
});

test('a leg without times: no result, and which leg', () => {
  const noArr = pasted(RPT + leg('ATL', 'MCO', '0900', '1030', '1:30') + leg('MCO', 'LGA', '1200', '', '1:30'));
  assert.match(text(noArr.lattCard()), /MCO–LGA has no landing time/);          // said at once after the paste
  none(noArr, /MCO–LGA has no landing time/);
  choose(noArr, 0); none(noArr, /MCO–LGA has no landing time/);
  choose(noArr, 1); type(noArr, 'f117-latt-block', '1:30');
  assert.strictEqual(before(noArr), 90, 'the last leg with its block typed needs no times');
  const noDep = pasted(RPT + leg('ATL', 'MCO', '', '1030', '1:30') + leg('MCO', 'LGA', '1200', '1330', '1:30'));
  assert.strictEqual(before(noDep), 90);
  choose(noDep, 0); none(noDep, /ATL–MCO has no takeoff time/);
  type(noDep, 'f117-latt-block', '1:30'); assert.strictEqual(before(noDep), 270);
});

test('an airport without a known time zone: said for a leg that needs it; the last leg goes by its block', () => {
  const p = pasted(RPT + leg('ATL', 'XQX', '0900', '1030', '1:30') + leg('XQX', 'ATL', '1200', '1330', '1:30'));
  assert.strictEqual(before(p), 90);
  assert.match(text(p.lattCard()), /XQX local time unknown/);
  choose(p, 0); assert.strictEqual(before(p), 270);                 // out of ATL and into ATL are known
  const q = pasted(RPT + leg('XQX', 'ATL', '0900', '1030', '1:30') + leg('ATL', 'MCO', '1200', '1330', '1:30'));
  choose(q, 0); none(q, /Time zone of XQX unknown/);
});

test('over midnight and another time zone: local time of the airport the leg leaves', () => {
  const p = pasted('Rpt- 1500 24DEC\n' + leg('ATL', 'MSP', '1600', '1745', '2:45') + leg('MSP', 'ATL', '2200', '0130', '2:30'));
  let r = p.latt();
  assert.strictEqual(r.LLBI_Z - r.PUSH_Z, 150);
  const hhmm = (z) => { const m = (z + 2880) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  assert.ok(text(p.lattCard()).includes(hhmm(r.PUSH_Z - 360) + 'L MSP'));
  assert.ok(text(p.lattCard()).includes(hhmm(r.LLBI_Z - 300) + 'L ATL'));
  choose(p, 0); r = p.latt();
  assert.strictEqual(r.LLBI_Z - r.PUSH_Z, 9 * 60 + 30);             // 16:00 to 01:30
  assert.ok(text(p.lattCard()).includes(hhmm(r.PUSH_Z - 300) + 'L ATL'));
});

test('block and times in the text that don\'t fit together: said', () => {
  const p = pasted(THREE.replace(/1:30\n$/, '3:30\n'));
  assert.strictEqual(before(p), 90);
  assert.match(text(p.lattCard()), /LGA–ATL: the text says block 03:30, its times say 01:30/);
  assert.doesNotMatch(text(pasted(THREE).lattCard()), /the text says/);
});

test('saved by an older version: the summed block never comes back as one leg\'s block', () => {
  const s = pasted(THREE).saved();
  const old = (blockRaw, legs) => openPage({ ...s, legs: legs || s.legs, latt: { blockRaw, taxiOutRaw: '20', taxiInRaw: '8' } }, NOW);
  for (const raw of ['4:30', '2:45']) { const p = old(raw); assert.strictEqual(box(p), '1:30'); assert.strictEqual(before(p), 90); }
  assert.strictEqual(before(old('2:00', s.legs.slice(0, 1))), 120, 'one leg: a block typed over the read one stays');
  assert.strictEqual(before(old('2:00', [])), 120, 'no legs: as typed');
});

test('Clear, Clear legs and a new paste leave no choice behind', () => {
  const p = pasted(THREE), first = openPage(null, NOW);
  choose(p, 0); type(p, 'f117-latt-block', '2:00');
  p.paste(THREE);
  assert.strictEqual(before(p), 90);
  choose(p, 0); type(p, 'f117-latt-block', '2:00');
  p.el('f117-reset').fire('click'); first.el('f117-reset').fire('click');
  assert.deepStrictEqual(p.saved().latt, first.saved().latt);
  const q = pasted(THREE); q.el('f117-clear-legs').fire('click');
  assert.strictEqual(box(q), ''); assert.strictEqual(q.saved().legs.length, 0);
});
