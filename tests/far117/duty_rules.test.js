'use strict';

// Segments and deadheads, "Not acclimated", and the latest takeoff from the block time (block is out to in: it holds
// both taxis). Made-up duties; expected times worked out by hand.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, engine, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-24', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', legs: [], reportRaw: '0800', reportMins: 480, rapEnabled: false, rapStartRaw: '', ...o,
  latt: { blockRaw: '', taxiOutRaw: '', ...(o && o.latt) } });
const type = (p, id, v, ev = 'input') => { const e = p.el(id); e.value = v; e.fire(ev); };
const tick = (p, id, on) => { const e = p.el(id); e.checked = on; e.fire('change'); };
const THREE = 'Rpt- 0800 24DEC\nDL9001 : ATL-MCO\nDep- 0900 24DEC  Arr- 1030 24DEC  Blk- 1:30\nDL9002 : MCO-LGA\nDep- 1200 24DEC  Arr- 1445 24DEC  Blk- 2:45\n' +
  'DL9003 : LGA-ATL\nDep- 1600 24DEC  Arr- 1840 24DEC  Blk- 2:40';
const segments = (p) => [p.saved().segments, p.whole().match(/id="f117-segs"[^>]*value="(\d*)"/)[1]].map(Number);

test('segments: a deadhead after the last operating leg doesn\'t count, one inside the duty does', () => {
  const p = openPage(null, NOW), dh = (i) => p.window._f117ToggleDH(i);
  p.paste(THREE);
  assert.deepStrictEqual(segments(p), [3, 3]);
  dh(2); assert.deepStrictEqual(segments(p), [2, 2]);               // last leg deadhead
  dh(1); assert.deepStrictEqual(segments(p), [1, 1]);               // the last two
  dh(2); assert.deepStrictEqual(segments(p), [3, 3]);               // the middle one only
  dh(0); assert.deepStrictEqual(segments(p), [3, 3]);               // the first two
  dh(0); dh(1); assert.deepStrictEqual(segments(p), [3, 3]);
  const all = openPage(null, NOW);
  all.paste(THREE); [0, 1, 2].forEach((i) => all.window._f117ToggleDH(i));
  assert.deepStrictEqual(segments(all), [3, 3], 'only deadheads: nothing is left out');
});

test('segments: read again counts the same way, and a new paste counts anew', () => {
  const p = openPage(null, NOW);
  p.paste(THREE);
  type(p, 'f117-segs', '5');
  p.window._f117ToggleDH(2);
  assert.deepStrictEqual(segments(p), [5, 5], 'a number the pilot typed stays');
  assert.match(openPage(p.saved(), NOW).whole(), /id="f117-segs"[^>]*value="5"/);
  p.paste(THREE);
  assert.deepStrictEqual(segments(p), [3, 3]);
  p.window._f117ToggleDH(2);
  assert.deepStrictEqual(segments(p), [2, 2]);
});

test('segments saved by v2.0.32: typed when it isn\'t the number of legs', () => {
  const legs = [0, 1, 2].map((i) => ({ depApt: 'ATL', arrApt: 'ATL', depLocal: 600 + i * 120, arrLocal: 660 + i * 120, blockMins: 60, isDH: false }));
  const q = openPage(state({ legs, segments: 3 }), NOW); q.window._f117ToggleDH(2);
  assert.strictEqual(q.saved().segments, 2);
  const typed = openPage(state({ legs, segments: 6 }), NOW); typed.window._f117ToggleDH(2);
  assert.strictEqual(typed.saved().segments, 6);
});

test('not acclimated: 30 minutes less in Tables B and C, off by default', () => {
  const max = (o) => openPage(state(o), NOW).calc().maxFDP;
  for (const crewType of ['2pilot', '3pilot', '4pilot']) for (const reportRaw of ['0030', '0500', '0800', '1300', '2330']) {
    assert.strictEqual(max({ crewType, reportRaw, notAcclimated: true }), max({ crewType, reportRaw }) - 30, crewType + ' ' + reportRaw);
  }
  assert.strictEqual(openPage(null, NOW).whole().match(/id="f117-not-acclimated"[^>]*>/)[0].includes('checked'), false);
  const p = openPage(state({ rapEnabled: true, rapStartRaw: '0700', crewType: '4pilot' }), NOW), before = p.calc().llbiZ;
  tick(p, 'f117-not-acclimated', true);
  assert.match(text(p.results()), /changed.*Calculate/);
  assert.strictEqual(p.calc().llbiZ, before - 30);                  // also in the limit from the RAP
  assert.match(text(p.results()), /Max FDP \(not acclimated, −0:30\)/);
  assert.match(text(p.openTable().body), /30 minutes less/);
  assert.match(text(p.whole()), /72 hours.*36 hours.*base time/);
  assert.strictEqual(openPage(p.saved(), NOW).calc().llbiZ, before - 30, 'kept after a reload');
});

const at = (z) => { const m = (z - 300 + 2880) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

test('latest takeoff = latest block-in − block + taxi out; pushback = latest block-in − block', () => {
  // report 08:00, one segment: 14 hours, 22:00
  for (const [block, out, push, takeoff] of [['0200', '20', '20:00', '20:20'], ['5:30', '15', '16:30', '16:45'], ['1:10', '0:30', '20:50', '21:20'], ['0200', '0', '20:00', '20:00']]) {
    const r = openPage(state({ latt: { blockRaw: block, taxiOutRaw: out } }), NOW).latt();
    assert.deepStrictEqual([at(r.PUSH_Z), at(r.LATT_Z)], [push, takeoff]);
  }
});

test('without a taxi-out time: only the pushback time, and it says so', () => {
  const p = openPage(state({ latt: { blockRaw: '0200' } }), NOW), r = p.latt(), card = text(p.lattCard());
  assert.deepStrictEqual([at(r.PUSH_Z), r.LATT_Z], ['20:00', null]);
  assert.match(card, /Latest Pushback/);
  assert.match(card, /No taxi-out time: this is the pushback time, not the takeoff/);
  assert.doesNotMatch(card, /Latest Acceptable Takeoff/);
  assert.match(text(p.countdown()), /To pushback/);
  assert.doesNotMatch(text(p.countdown()), /To LATT/);
  assert.match(p.results(), />PUSH</);
});

test('taxi in is gone: a value saved by an older version changes nothing', () => {
  const r = (latt) => { const x = openPage(state({ latt: { blockRaw: '0200', taxiOutRaw: '20', ...latt } }), NOW).latt(); return [x.PUSH_Z, x.LATT_Z]; };
  assert.deepStrictEqual(r({ taxiInRaw: '15' }), r({}));
  assert.doesNotMatch(openPage(state(), NOW).whole(), /Taxi in/i);
  const e = engine();
  assert.deepStrictEqual({ ...e.computeLATT(480, 840, 120, 15, 20) }, { LLBI: 1320, LATT: 1220, PUSH: 1200 });
  assert.deepStrictEqual({ ...e.computeLATT(480, 840, 120, 15, null) }, { LLBI: 1320, LATT: null, PUSH: 1200 });
});

test('taxi out that can\'t be read, or is as long as the block: no result', () => {
  for (const out of ['x', '1:75', '2:00', '150']) {
    const p = openPage(state({ latt: { blockRaw: '0200', taxiOutRaw: out } }), NOW);
    p.latt();
    assert.match(text(p.lattCard()), /[Tt]axi[- ]out/, out);
    assert.doesNotMatch(text(p.lattCard()), /Latest (Acceptable|Pushback)/, out);
  }
});
