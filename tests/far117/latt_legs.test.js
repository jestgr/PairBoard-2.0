'use strict';

// The latest pushback of a duty with several legs: that leg alone has to block in within the limit; later legs don't
// count. Made-up duties, 24 December (ATL, MCO, LGA: UTC-5; MSP: UTC-6); expected times worked out by hand.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';                                 // 07:00 in ATL, before the duty
const type = (p, id, v, ev = 'input') => { const e = p.el(id); e.value = v; e.fire(ev); };
const choose = (p, i) => type(p, 'f117-latt-leg', String(i), 'change');
const leg = (a, b, dep, arr, blk) => `DL9001 : ${a}-${b}\n` + (dep ? `Dep- ${dep} 24DEC  ` : '') + (arr ? `Arr- ${arr} 24DEC  ` : '') + (blk ? `Blk- ${blk}` : '') + '\n';
const RPT = 'Rpt- 0800 24DEC\n';
const trip = (a, b, c) => RPT + leg('ATL', 'MCO', '0900', ...a) + leg('MCO', 'LGA', '1200', ...b) + leg('LGA', 'ATL', '1500', ...c);
const THREE = trip(['1030', '1:30'], ['1330', '1:30'], ['1630', '1:30']);
const pasted = (t, now) => { const p = openPage(null, now || NOW); p.paste(t); return p; };
const hhmm = (z, off) => { const m = (z + off + 2880) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const push = (p) => hhmm(p.latt().PUSH_Z, -300);
const limit = (p) => hhmm(p.latt().LLBI_Z, -300);
const pushes = (p, legs) => legs.map((i) => { choose(p, i); return push(p); });
const box = (p) => p.whole().match(/id="f117-latt-block"[^>]*value="([^"]*)"/)[1];
const options = (p) => [...p.whole().matchAll(/<option value="(\d+)"( selected)?>([^<]*)</g)].map((m) => [m[1], !!m[2], m[3]]);
const none = (p, say) => { p.latt(); assert.match(text(p.lattCard()), say); assert.doesNotMatch(text(p.lattCard()), /(Latest (Pushback|Acceptable)|Cautious)/); };
const shows = (p, time, code) => assert.ok(text(p.lattCard()).includes(time + 'L ' + code), text(p.lattCard()));

test('3 legs of 1:30, limit 21:00: pushback 19:30 for every leg, in the time of its own airport', () => {
  const p = pasted(THREE);
  assert.deepStrictEqual(options(p), [['0', true, '1. ATL–MCO'], ['1', false, '2. MCO–LGA'], ['2', false, '3. LGA–ATL']]);
  assert.match(text(p.lattCard()), /Latest Pushback, ATL–MCO LLBI − 01:30 block/);          // at once after the paste
  assert.strictEqual(limit(p), '21:00');
  for (const [i, from, to] of [[0, 'ATL', 'MCO'], [1, 'MCO', 'LGA'], [2, 'LGA', 'ATL']]) {
    choose(p, i);
    assert.match(text(p.lattCard()), new RegExp('Latest Pushback, ' + from + '–' + to));    // at once after choosing
    shows(p, '19:30', from); shows(p, '21:00', to);
    assert.doesNotMatch(text(p.lattCard()), /ground times/);
    assert.strictEqual(push(p), '19:30');
  }
  type(p, 'f117-latt-txout', '20');
  assert.strictEqual(hhmm(p.latt().LATT_Z, -300), '19:30', 'taxi out never makes the takeoff later');
  assert.strictEqual(options(openPage(p.saved(), NOW))[2][1], true, 'the choice is kept after a reload');
});

test('legs of 1:30, 2:10 and 0:55: 19:30, 18:50, 20:05; the last a deadhead: limit 22:00, legs 1 and 2 at 20:30', () => {
  assert.deepStrictEqual(pushes(pasted(trip(['1030', '1:30'], ['1410', '2:10'], ['1555', '0:55'])), [0, 1, 2]), ['19:30', '18:50', '20:05']);
  const p = pasted(THREE);
  p.window._f117ToggleDH(2);
  assert.strictEqual(limit(p), '22:00');
  assert.deepStrictEqual(pushes(p, [0, 1]), ['20:30', '20:30']);
});

test('first shown: the next operating leg not yet at its planned departure', () => {
  const on = (now, t) => { const p = pasted(t || THREE, now); return options(p).findIndex((o) => o[1]); };
  assert.strictEqual(on('2026-12-24T13:59:00Z'), 0);                // departures 14:00Z, 17:00Z, 20:00Z
  assert.strictEqual(on('2026-12-24T14:00:00Z'), 1);
  assert.strictEqual(on('2026-12-24T16:59:00Z'), 1);
  assert.strictEqual(on('2026-12-24T18:00:00Z'), 2);
  assert.strictEqual(on('2026-12-24T23:00:00Z'), 2, 'all past: the last one');
  assert.strictEqual(on('2026-12-26T18:00:00Z'), 0, 'duty on an earlier day');
  assert.strictEqual(on('2026-12-20T18:00:00Z'), 0, 'duty on a later day');
  // over midnight it is still the same duty: 21:00–22:30, 23:30–01:00, 01:45–03:00 (06:45Z on the 25th)
  const night = 'Rpt- 2000 24DEC\n' + leg('ATL', 'MCO', '2100', '2230', '1:30') + leg('MCO', 'LGA', '2330', '0100', '1:30') + leg('LGA', 'ATL', '0145', '0300', '1:15');
  assert.strictEqual(on('2026-12-25T06:00:00Z', night), 2);
  assert.strictEqual(on('2026-12-25T12:00:00Z', night), 2);
  // a deadhead is passed over
  const p = pasted(THREE, '2026-12-24T15:00:00Z');
  p.window._f117ToggleDH(1);
  assert.deepStrictEqual(options(p).map((o) => o[0] + o[1]), ['0false', '2true']);
});

test('the page was open while a leg left: Calculate goes on to the next; a chosen leg stays', () => {
  const auto = pasted(THREE).saved(), p = pasted(THREE); choose(p, 0);
  assert.strictEqual(openPage(auto, '2026-12-24T15:00:00Z').latt().leg, 1);
  assert.strictEqual(openPage(p.saved(), '2026-12-24T15:00:00Z').latt().leg, 0);
  type(p, 'f117-latt-block', '2:00');
  assert.strictEqual(openPage(p.saved(), '2026-12-24T18:00:00Z').latt().leg, 0, 'a typed block keeps its leg');
  const q = pasted(THREE, '2026-12-24T15:00:00Z'); type(q, 'f117-latt-block', '2:00');
  const later = openPage(q.saved(), '2026-12-24T18:00:00Z');
  assert.deepStrictEqual([later.latt().leg, push(later)], [1, '19:00']);
  // the same page, its clock moved on: what the boxes show is the leg that is worked out
  const r = pasted(trip(['1030', '1:30'], ['1410', '2:10'], ['1555', '0:55'])), Now = r.window.Date;
  r.window.Date = class extends Now { constructor(...a) { if (a.length) super(...a); else super('2026-12-24T15:00:00Z'); } };
  assert.strictEqual(r.latt().leg, 1);
  assert.deepStrictEqual([r.el('f117-latt-leg').value, r.el('f117-latt-block').value], ['1', '2:10']);
});

test('a typed block counts only for its leg', () => {
  const p = pasted(trip(['1030', '1:30'], ['1345', '1:45'], ['1630', '1:30']));
  choose(p, 1);
  assert.strictEqual(p.el('f117-latt-block').value, '1:45');
  type(p, 'f117-latt-block', '2:00');
  assert.strictEqual(push(p), '19:00');
  assert.strictEqual(box(openPage(p.saved(), NOW)), '2:00');
  choose(p, 2);
  assert.deepStrictEqual([p.el('f117-latt-block').value, push(p)], ['1:30', '19:30']);
  type(p, 'f117-latt-block', '');
  none(p, /Enter the flight time and taxi in, or the block/);
  choose(p, 1); type(p, 'f117-latt-block', '2:00');
  p.window._f117ToggleDH(1);
  assert.strictEqual(push(p), '19:30', 'it goes with its leg');
  p.window._f117ToggleDH(0); p.window._f117ToggleDH(2);
  none(p, /only deadheads/);
});

test('flight time and taxi times are those of one leg: they go when another is chosen, and hold their leg', () => {
  const p = pasted(THREE), boxes = () => ['flight', 'txin', 'txout'].map((k) => p.el('f117-latt-' + k).value);
  type(p, 'f117-latt-flight', '1:05'); none(p, /Enter the taxi in/);
  type(p, 'f117-latt-txin', '0:10'); type(p, 'f117-latt-txout', '0:15');
  const r = p.latt();
  assert.deepStrictEqual([hhmm(r.LATT_Z, -300), hhmm(r.PUSH_Z, -300)], ['19:45', '19:30']);
  assert.match(text(p.lattCard()), /Latest Acceptable Takeoff, ATL–MCO/);
  assert.strictEqual(openPage(p.saved(), '2026-12-24T15:00:00Z').latt().leg, 0, 'also when that leg has left');
  choose(p, 1);
  assert.deepStrictEqual(boxes(), ['', '', '']);
  assert.match(text(p.lattCard()), /Cautious Takeoff, MCO–LGA/);
  type(p, 'f117-latt-flight', '1:05'); type(p, 'f117-latt-txin', '5');
  p.paste(THREE);
  assert.deepStrictEqual([p.saved().latt.flightRaw, p.saved().latt.taxiInRaw], ['', '']);
});

test('a leg taken out: segments, limit and pushback at once', () => {
  const p = pasted(THREE);
  assert.match(text(p.results()), /Max FDP 13:00/);
  p.window._f117RemoveLeg(2);
  assert.deepStrictEqual([p.saved().segments, p.saved().legs.length], [2, 2]);
  assert.match(text(p.results()), /Max FDP 14:00/);
  shows(p, '20:30', 'ATL');                                          // no tap on Calculate in between
  // the chosen leg stays the same flight; taken out itself, the next one is shown
  const q = pasted(THREE); choose(q, 2); type(q, 'f117-latt-block', '2:00');
  q.window._f117RemoveLeg(0);
  assert.match(text(q.lattCard()), /Latest Pushback, LGA–ATL LLBI − 02:00/);
  q.window._f117RemoveLeg(1);
  assert.match(text(q.lattCard()), /Latest Pushback, MCO–LGA LLBI − 01:30/);
  assert.strictEqual(q.saved().segments, 1);
  assert.doesNotMatch(q.whole(), /_f117RemoveLeg/, 'the last one goes with Clear legs');
  q.window._f117RemoveLeg(0);
  assert.strictEqual(q.saved().legs.length, 1);
  // a slip: the text can be read again
  assert.match(q.whole(), /id="f117-read-again">/);
  q.el('f117-read-text').value = THREE; q.el('f117-read-again').fire('click');
  assert.deepStrictEqual([q.saved().legs.length, q.saved().segments], [3, 3]);
  assert.match(q.whole(), /id="f117-read-again" disabled/);
  // a number the pilot typed stays
  const t = pasted(THREE); type(t, 'f117-segs', '5'); t.window._f117RemoveLeg(2);
  assert.strictEqual(t.saved().segments, 5);
});

test('segments lowered, a deadhead marked, a new duty read: limit and pushback at once', () => {
  const p = pasted(THREE);
  type(p, 'f117-segs', '');
  assert.doesNotMatch(text(p.results()), /Max FDP/);
  assert.strictEqual(p.lattCard(), '');
  type(p, 'f117-segs', '2');
  assert.match(text(p.results()), /Max FDP 14:00/);
  shows(p, '20:30', 'ATL');
  const q = pasted(THREE);
  q.window._f117ToggleDH(2);
  shows(q, '20:30', 'ATL');
  q.paste(THREE);
  assert.match(text(q.results()), /Max FDP 13:00/);
  shows(q, '19:30', 'ATL');
});

test('times: only the block of the chosen leg is needed', () => {
  const p = pasted(RPT + leg('ATL', 'MCO', '0900', '1030', '1:30') + leg('MCO', 'LGA', '1200', '', '') + leg('LGA', 'ATL', '1500', '', '1:10'));
  assert.deepStrictEqual(pushes(p, [0, 2]), ['19:30', '19:50']);
  choose(p, 1); none(p, /MCO–LGA has no block time/);
  type(p, 'f117-latt-block', '1:30'); assert.strictEqual(push(p), '19:30');
  // an airport without a known time zone
  const q = pasted(RPT + leg('ATL', 'XQX', '0900', '1030', '1:30') + leg('XQX', 'ATL', '1200', '1330', '1:30'));
  assert.match(text(q.lattCard()), /XQX local time unknown/);
  assert.deepStrictEqual(pushes(q, [0, 1]), ['20:30', '20:30']);
});

test('another time zone: local time where the leg leaves, the limit where it lands', () => {
  const p = pasted('Rpt- 1500 24DEC\n' + leg('ATL', 'MSP', '1600', '1745', '2:45') + leg('MSP', 'ATL', '2200', '0130', '2:30'));
  let r = p.latt();
  assert.strictEqual(r.LLBI_Z - r.PUSH_Z, 165);
  shows(p, hhmm(r.PUSH_Z, -300), 'ATL'); shows(p, hhmm(r.LLBI_Z, -360), 'MSP');
  choose(p, 1); r = p.latt();
  assert.strictEqual(r.LLBI_Z - r.PUSH_Z, 150);
  shows(p, hhmm(r.PUSH_Z, -360), 'MSP'); shows(p, hhmm(r.LLBI_Z, -300), 'ATL');
});

test('block and times in the text that don\'t fit together: said, for the chosen leg only', () => {
  const p = pasted(THREE.replace(/1:30\n$/, '3:30\n'));
  assert.doesNotMatch(text(p.lattCard()), /the text says/);
  choose(p, 2);
  assert.strictEqual(push(p), '19:30');
  assert.match(text(p.lattCard()), /LGA–ATL: the text says block 03:30, its times say 01:30/);
});

test('saved by an older version: the summed block never comes back as one leg\'s block', () => {
  const s = pasted(THREE).saved();
  const old = (blockRaw, legs) => openPage({ ...s, legs: legs || s.legs, latt: { blockRaw, taxiOutRaw: '20', taxiInRaw: '8' } }, NOW);
  for (const raw of ['4:30', '2:45']) { const p = old(raw); assert.strictEqual(box(p), '1:30'); assert.strictEqual(push(p), '19:30'); }
  assert.strictEqual(push(old('2:00', s.legs.slice(0, 1))), '19:00', 'one leg: a block typed over the read one stays');
  assert.strictEqual(push(old('2:00', [])), '19:00', 'no legs: as typed');
});

test('Clear, Clear legs and a new paste leave no choice behind', () => {
  const p = pasted(THREE), first = openPage(null, NOW);
  choose(p, 1); type(p, 'f117-latt-block', '2:00');
  p.paste(THREE);
  assert.deepStrictEqual([p.latt().leg, push(p)], [0, '19:30']);
  choose(p, 1); type(p, 'f117-latt-block', '2:00');
  p.el('f117-reset').fire('click'); first.el('f117-reset').fire('click');
  assert.deepStrictEqual(p.saved().latt, first.saved().latt);
  const q = pasted(THREE); q.el('f117-clear-legs').fire('click');
  assert.strictEqual(box(q), ''); assert.strictEqual(q.saved().legs.length, 0);
});
