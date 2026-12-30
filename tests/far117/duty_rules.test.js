'use strict';

// Segments and deadheads, "Not acclimated", and the latest takeoff from the block time (block is out to in: it holds
// both taxis). Made-up duties; expected times worked out by hand.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, engine, text, html } = require('./far117_page');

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

// report 08:00, 3 segments: 13 hours, limit 21:00
const latt = (l) => { const p = openPage(state({ segments: 3, latt: l }), NOW), r = p.latt(); return { p, r, card: text(p.lattCard()), push: r && r.PUSH_Z != null ? at(r.PUSH_Z) : null, takeoff: r && r.LATT_Z != null ? at(r.LATT_Z) : null }; };
const NO_TIME = /Latest (Pushback|Acceptable)/;

test('flight time and taxi in give the takeoff; taxi out only the pushback, never a later takeoff', () => {
  for (const [out, push] of [['', null], ['0:15', '19:00'], ['15', '19:00'], ['0:45', '18:30'], ['0', '19:15']]) {
    const x = latt({ flightRaw: '1:35', taxiInRaw: '0:10', taxiOutRaw: out });
    assert.deepStrictEqual([x.takeoff, x.push], ['19:15', push], 'taxi out ' + out);
    assert.match(x.card, /Latest Acceptable Takeoff LLBI − 01:35 flight − 00:10 taxi in/);
    if (push) assert.match(x.card, /Latest Pushback Takeoff − 00:(15|45|00) taxi out/);
    else { assert.doesNotMatch(x.card, /Latest Pushback/); assert.match(x.card, /Enter taxi out for the pushback/); assert.doesNotMatch(text(x.p.countdown()), /To pushback/); }
    assert.match(text(x.p.countdown()), /To LATT/);
    assert.match(x.p.results(), />LATT</);
  }
  assert.strictEqual(latt({ flightRaw: '135', taxiInRaw: '0' }).takeoff, '19:25', 'a typed 0 is fine');
});

test('flight time without taxi in: no result, never a silent 0', () => {
  for (const l of [{ flightRaw: '1:35' }, { flightRaw: '1:35', taxiInRaw: ' ' }, { flightRaw: '1:35', blockRaw: '2:00', taxiOutRaw: '15' }]) {
    const x = latt(l);
    assert.match(x.card, /Enter the taxi in/);
    assert.doesNotMatch(x.card, NO_TIME);
  }
});

test('only the block: just the pushback; no takeoff on the card, the timeline or the countdown', () => {
  for (const taxi of [{}, { taxiOutRaw: '20' }, { taxiInRaw: '10' }, { taxiOutRaw: '20', taxiInRaw: '10' }]) {
    const x = latt({ blockRaw: '2:00', ...taxi });
    assert.deepStrictEqual([x.push, x.takeoff], ['19:00', null]);
    assert.match(x.card, /Latest Pushback LLBI − 02:00 block\. For the latest takeoff enter flight time and taxi in\./);
    assert.doesNotMatch(x.p.lattCard(), />LATT<|Acceptable/);
    assert.doesNotMatch(x.p.results(), />LATT</);
    assert.match(x.p.results(), />PUSH</);
    assert.match(text(x.p.countdown()), /To pushback/);
    assert.doesNotMatch(text(x.p.countdown()), /To LATT/);
  }
  assert.doesNotMatch(html, /cautious takeoff/i);
});

test('flight time and block: flight time decides', () => {
  const x = latt({ flightRaw: '1:35', taxiInRaw: '10', blockRaw: '2:00' });
  assert.deepStrictEqual([x.takeoff, x.push], ['19:15', null]);
  assert.doesNotMatch(x.card, /For the latest takeoff/);
  assert.strictEqual(latt({ flightRaw: '1:35', taxiInRaw: '10', blockRaw: 'x' }).takeoff, '19:15');
});

test('the fields say which time is which', () => {
  const h = openPage(state(), NOW).whole();
  for (const l of ['Flight time (takeoff to landing)', 'Block (gate to gate)', 'Taxi in (mins)', 'Taxi out (mins, optional)']) assert.ok(h.includes(l), l);
});

test('a time that can\'t be read: no result, and which one', () => {
  for (const [l, say] of [[{ flightRaw: 'x', taxiInRaw: '10' }, /flight time can't be read/], [{ flightRaw: '0', taxiInRaw: '10' }, /flight time can't be read/],
    [{ flightRaw: '1:75', taxiInRaw: '10', blockRaw: '2:00' }, /flight time can't be read/], [{ flightRaw: '1:35', taxiInRaw: '1:75' }, /taxi-in time can't be read/],
    [{ flightRaw: '1:35', taxiInRaw: '10', taxiOutRaw: 'x' }, /taxi-out time can't be read/], [{ blockRaw: '2:00', taxiOutRaw: 'x' }, /taxi-out time can't be read/],
    [{ blockRaw: '2:75' }, /block time can't be read/], [{}, /Enter the flight time and taxi in, or the block/]]) {
    const x = latt(l);
    assert.match(x.card, say); assert.doesNotMatch(x.card, NO_TIME);
  }
});

test('a takeoff or pushback at or before the report: none', () => {
  assert.match(latt({ flightRaw: '12:30', taxiInRaw: '30' }).card, /No legal takeoff.*takeoff would have to be at 08:00L/);
  assert.match(latt({ flightRaw: '12:00', taxiInRaw: '30', taxiOutRaw: '40' }).card, /No legal takeoff.*pushback would have to be at 07:50L/);
});

test('the engine: flight time first, else the block', () => {
  const e = engine(), f = (...a) => ({ ...e.computeLATT(480, 780, ...a) });
  assert.deepStrictEqual(f(120, 10, 15, 95), { LLBI: 1260, LATT: 1155, PUSH: 1140 });
  assert.deepStrictEqual(f(null, 10, null, 95), { LLBI: 1260, LATT: 1155, PUSH: null });
  assert.deepStrictEqual(f(120, 10, 15, null), { LLBI: 1260, LATT: null, PUSH: 1140 });
  assert.deepStrictEqual(f(120, null, 15, 95), { LLBI: 1260, LATT: null, PUSH: null });
  assert.deepStrictEqual(f(null, null, null, null), { LLBI: 1260, LATT: null, PUSH: null });
});
