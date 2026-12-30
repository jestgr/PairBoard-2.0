'use strict';

// No usable limit while another limit is broken: segments with 3 or 4 pilots (117.17(d)), flight time (117.11), RAP (117.21).
// Deadheads: not flight time; a segment for the contract, not for the federal table. Made-up duties, times worked out by hand.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, engine, text } = require('./far117_page');

const NOW = '2026-12-24T09:00:00Z';
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-24', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', legs: [], reportRaw: '0700', reportMins: 420, rapEnabled: false, rapStartRaw: '', ...o,
  latt: { blockRaw: '', taxiOutRaw: '', ...(o && o.latt) } });
// legs between airports on Eastern time, [takeoff, landing, deadhead]
const legs = (...l) => l.map(([dep, arr, isDH], i) => ({ depApt: i % 2 ? 'MCO' : 'ATL', arrApt: i % 2 ? 'ATL' : 'MCO', depLocal: hm(dep), arrLocal: hm(arr), blockMins: hm(arr) - hm(dep), isDH: !!isDH }));
const hm = (t) => +t.slice(0, 2) * 60 + +t.slice(2);
const type = (p, id, v) => { const e = p.el(id); e.value = v; e.fire('input'); };

test('3 or 4 pilots: more than 3 flight segments gives no limit and says why', () => {
  for (const crewType of ['3pilot', '4pilot']) for (const restClass of ['1', '2', '3']) {
    assert.ok(openPage(state({ crewType, restClass, segments: 3 }), NOW).calc());
    for (const segments of [4, 7]) {
      const p = openPage(state({ crewType, restClass, segments, segmentsTyped: true, latt: { flightRaw: '1:35', taxiInRaw: '10' } }), NOW);
      assert.strictEqual(p.calc(), undefined);
      const t = text(p.results());
      assert.match(t, /No limit/); assert.match(t, /at most 3 flight segments/); assert.match(t, /117\.17\(d\)/); assert.match(t, new RegExp('has ' + segments));
      assert.doesNotMatch(t, /LLBI|Max FDP/);
      assert.strictEqual(p.latt(), undefined);
      assert.doesNotMatch(text(p.lattCard()), /Latest (Pushback|Acceptable)/);
    }
  }
  assert.ok(openPage(state({ segments: 4 }), NOW).calc(), '2 pilots may');
});

test('3 pilots: a deadhead is no flight segment', () => {
  const four = [['0800', '0900'], ['1000', '1100', true], ['1200', '1300'], ['1400', '1500']];
  assert.ok(openPage(state({ crewType: '3pilot', legs: legs(...four), segments: 4, segmentsTyped: false }), NOW).calc());
  four[1] = ['1000', '1100'];
  assert.strictEqual(openPage(state({ crewType: '3pilot', legs: legs(...four), segments: 4, segmentsTyped: false }), NOW).calc(), undefined);
});

test('flight time over the maximum: no takeoff and no pushback, and it says why', () => {
  for (const latt of [{ blockRaw: '9:10' }, { flightRaw: '8:50', taxiInRaw: '10', taxiOutRaw: '10' }, { flightRaw: '8:45', taxiInRaw: '10', blockRaw: '9:10' }, { flightRaw: '9:01', taxiInRaw: '0' }]) {
    const p = openPage(state({ latt }), NOW), r = p.latt();
    assert.deepStrictEqual([r.LATT_Z, r.PUSH_Z], [null, null], JSON.stringify(latt));
    const t = text(p.lattCard());
    assert.match(t, /No legal takeoff/); assert.match(t, /flight time/i); assert.match(t, /09:00/); assert.match(t, /117\.11/);
    assert.doesNotMatch(t, /Latest (Pushback|Acceptable)/);
    assert.doesNotMatch(p.results(), />(LATT|PUSH)</);
  }
  const ok = openPage(state({ latt: { blockRaw: '9:00' } }), NOW).latt();       // exactly the maximum is allowed
  assert.strictEqual(ok.PUSH_Z, ok.LLBI_Z - 540);
});

test('flight time counts up to and including the chosen leg, not the later ones', () => {
  const l = legs(['0730', '1130'], ['1200', '1600'], ['1630', '1740']);          // 4:00 + 4:00 + 1:10 = 9:10
  const at = (leg, x) => openPage(state({ legs: l, segments: 3, segmentsTyped: false, latt: { leg, blockTyped: false, ...x } }), NOW);
  for (const leg of [0, 1]) assert.ok(at(leg).latt().PUSH_Z != null, 'leg ' + leg);
  const p = at(2);
  assert.strictEqual(p.latt().PUSH_Z, null);
  assert.match(text(p.lattCard()), /09:10/);
  assert.match(text(p.results()), /Too much flight time.*09:10.*09:00/);
  // 0:40 + 10 + 10 = 1:00 for the last leg: 9:00 in all
  assert.ok(at(2, { flightRaw: '0:40', taxiInRaw: '10', taxiOutRaw: '10' }).latt().LATT_Z != null);
  l[1].isDH = true;                                                             // a deadhead before it is no flight time
  assert.ok(at(2).latt().PUSH_Z != null);
});

test('block total: operating legs only', () => {
  const total = (dh) => { const l = legs(['0800', '1000'], ['1030', '1130'], ['1200', '1400']); const order = dh === 1 ? l : dh === 0 ? [l[1], l[0], l[2]] : [l[0], l[2], l[1]];
    order[dh].isDH = true;
    order.forEach((x, i) => { x.depLocal = 480 + i * 180; x.arrLocal = x.depLocal + x.blockMins; });
    const p = openPage(state({ legs: order, segments: 3 }), NOW); p.calc(); return text(p.results()); };
  for (const dh of [0, 1, 2]) assert.match(total(dh), /Total block 04:00 of 09:00/, 'deadhead ' + dh);
});

test('segments: contract and federal figure, both named, only when they differ', () => {
  const p = openPage(state({ legs: legs(['0800', '0900'], ['1000', '1100', true], ['1200', '1300']), segments: 3, segmentsTyped: false }), NOW);
  assert.strictEqual(p.calc().maxFDP, 780);                                     // the contract's: 3 segments
  let t = text(p.results());
  assert.match(t, /Max FDP \(contract\) 13:00/); assert.match(t, /Max FDP \(federal\) 14:00/);
  assert.match(t, /Segments \(contract\) 3/); assert.match(t, /Segments \(federal\) 2/);
  p.window._f117ToggleDH(1);
  t = text(p.results());
  assert.doesNotMatch(t, /federal|contract/);
  p.window._f117ToggleDH(2);                                                    // after the last operating leg: in neither
  t = text(p.results());
  assert.doesNotMatch(t, /federal|contract/); assert.match(t, /Max FDP 14:00/); assert.match(t, /Segments 2/);
});

test('RAP that starts more than 14 hours before the report: said, at the limit and at the takeoff', () => {
  const run = (rapStartRaw) => { const p = openPage(state({ rapEnabled: true, rapStartRaw, latt: { flightRaw: '0:30', taxiInRaw: '5' } }), NOW); p.latt(); return p; };
  for (const host of ['results', 'lattCard']) {
    const t = text(run('1659')[host]());
    assert.match(t, /RAP is at most 14 hours/); assert.match(t, /117\.21/); assert.match(t, /14:01/); assert.match(t, /Check the RAP start/);
    assert.doesNotMatch(text(run('1700')[host]()), /at most 14 hours/);
  }
  assert.match(text(run('1659').results()), /LLBI \(not certain\)/);
});

test('under the result: what was not checked', () => {
  const p = openPage(state(), NOW); p.calc();
  assert.match(text(p.results()), /Not checked: hours of earlier days, extensions, rest\./);
});

test('30 in 168: dates and times that don\'t exist are refused', () => {
  const f = engine().parseDateTime;
  for (const [d, t] of [['2026-02-29', '10:00'], ['2026-02-30', '10:00'], ['2026-13-01', '10:00'], ['2026-00-10', '10:00'], ['2026-04-31', '10:00'], ['2026-12-24', '24:01'], ['2026-12-24', '25:00'], ['2026-12-24', '10:60'], ['04/31/2026', '10:00']]) {
    assert.strictEqual(f(d, t), null, d + ' ' + t);
  }
  const d = f('2028-02-29', '23:59');
  assert.deepStrictEqual([d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()], [1, 29, 23, 59]);
  const open = (o) => openPage(null, NOW, { 'far117.tab': 'rest', 'rest168.state': { mode: 'started', anchorDate: '2026-12-22', anchorTime: '10:00', proposedDate: '', proposedTime: '', ...o } });
  const shown = (p) => { const host = p.el('f117-rest-host'); host.querySelector('#r168-calc').fire('click'); return text(host.querySelector('#r168-results').innerHTML); };
  assert.match(shown(open({ anchorDate: '2026-02-30' })), /doesn't exist/);
  assert.doesNotMatch(shown(open({ anchorDate: '2026-02-30' })), /Latest legal FDP start/);
  assert.match(shown(open({ proposedDate: '2026-02-30', proposedTime: '10:00' })), /doesn't exist/);
  assert.doesNotMatch(shown(open({ proposedDate: '2026-02-30', proposedTime: '10:00' })), /LEGAL/);
});

test('days in Zulu: two days later is (+2)', () => {
  const p = openPage(state({ depApt: 'HNL', baseCity: 'HNL', crewType: '4pilot', reportRaw: '2300', latt: { flightRaw: '10:00', taxiInRaw: '10' } }), NOW);
  const r = p.latt();
  assert.strictEqual(r.LLBI_Z, 2 * 1440 + 120);                                 // 09:00Z a day later + 17 hours
  const t = text(p.lattCard());
  assert.match(t, /Latest Legal Block-In 02:00Z \(\+2\)/);
  assert.match(t, /15:50Z \(\+1\)/);
  assert.strictEqual(engine().clockTime(1380, 1500), '00:00 (+2)');
});
