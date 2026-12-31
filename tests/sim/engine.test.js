'use strict';

// PB.sim: one month built as PBS does. Every rule on a made-up package.

const test = require('node:test');
const assert = require('node:assert');
const { sim, H, D, weekend, trip, cat, weights, setup, run, months, ids, from, said, only, off, plain } = require('./sim_page.js');

// Four trips of 15 h, a week apart: together exactly the 60 h of a line
const four = () => [trip('A', 0, 3, 15), trip('B', 7, 3, 15), trip('C', 14, 3, 15), trip('D', 21, 3, 15)];
// A month with something every day: 1 to 4 days, 5 to 6 h a day
const big = () => { const out = []; for (let d = 0; d < 28; d++) for (let n = 1; n <= 4; n++) for (let k = 0; k < 4; k++) if (d + n <= 31) out.push(trip(d + '-' + n + '-' + k, d, n, n * (5 + k / 4))); return out; };

test('the same seed gives the same month, another seed another one', () => {
  const s = setup(big(), [off(1, [5, 6]), { n: 2, kind: 'award', fits: (t) => t.days === 3 }], { category: cat({ goneByDecile: Array(10).fill(0.4) }) });
  assert.deepStrictEqual(plain(sim.run(s, 5)), plain(sim.run(s, 5)));
  assert.deepStrictEqual(plain(sim.run(setup(big(), [off(1, [5, 6]), { n: 2, kind: 'award', fits: (t) => t.days === 3 }], { category: cat({ goneByDecile: Array(10).fill(0.4) }) }), 5)), plain(sim.run(s, 5)));
  assert.notDeepStrictEqual(ids(sim.run(s, 5)), ids(sim.run(s, 6)));
});

test('every month: credit in the window, stops at the threshold, no overlap, rest kept', () => {
  const s = setup(big(), [off(1, [5, 6, 12, 13]), { n: 2, kind: 'avoid', fits: (t) => t.days === 1 }, { n: 3, kind: 'award', fits: (t) => t.days === 4 }], { category: cat({ thresholdH: 70, goneByDecile: Array(10).fill(0.6) }) });
  for (const m of months(s, 60)) {
    assert.ok(m.full && m.credit >= 60 * H && m.credit <= 80 * H);
    assert.strictEqual(m.credit, m.trips.reduce((a, x) => a + x.trip.credit, 0));
    m.trips.slice(1).forEach((x, i) => assert.ok(x.trip.start >= m.trips[i].trip.end + m.trips[i].trip.rest));
    const smallest = Math.min(...m.trips.map((x) => x.trip.credit));
    assert.ok(m.credit - smallest < 70 * H, 'a trip was added after the threshold');
  }
});

test('gone before your turn: more for a junior pilot, and the trips the category likes go first', () => {
  const c = cat({ weights: weights({ 'weekend day': -2 }), goneByDecile: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] });
  assert.deepStrictEqual([1, 10, 15].map((r) => Math.round(100 * sim.gone(c, sim.position(c, r)))), [5, 50, 75]);
  assert.strictEqual(sim.gone(c, 1), 0.9);
  const days = (rank) => { let n = 0; months(setup(big(), [], { category: c, rank }), 60).forEach((m) => m.trips.forEach((x) => { n += x.trip.features['weekend day']; })); return n / 60; };
  const senior = days(1), middle = days(10), junior = days(18);
  assert.ok(senior < middle && middle < junior, [senior, middle, junior].join(' '));
});

test('above the regular lines: probably reserve', () => {
  assert.ok(sim.position(cat(), 20) <= 1 && sim.position(cat(), 21) > 1);
});

test('a category that isn\'t known gets the average of its seat', () => {
  const c = sim.category('BOS-220-CA'), ca = Object.keys(sim.CATEGORIES).filter((k) => /CA$/.test(k));
  assert.strictEqual(c.known, false);
  assert.ok(Math.abs(c.goneByDecile[5] - ca.reduce((a, k) => a + sim.CATEGORIES[k].goneByDecile[5], 0) / ca.length) < 1e-9);
  assert.strictEqual(sim.category('NYC-73N-CA').known, true);
});

test('coverage: December has its own numbers where they are known', () => {
  const dec = (x) => ({ coverageByDecile: Array(10).fill(x) }), c = cat({ december: dec(0.9) });
  assert.deepStrictEqual([sim.coverage(c, 0.95, true), sim.coverage(c, 0.95, false), sim.coverage(cat(), 0.95, true)], [0.9, 0, 0]);
  const avg = sim.category('BOS-220-CA'), ca = Object.entries(sim.CATEGORIES).filter(([k]) => /CA$/.test(k)).map(([, v]) => (v.december || v).coverageByDecile[9]);
  assert.ok(Math.abs(sim.coverage(avg, 0.95, true) - ca.reduce((a, b) => a + b, 0) / ca.length) < 1e-9);
});

test('the patterns: 71 categories, each complete', () => {
  assert.strictEqual(Object.keys(sim.CATEGORIES).length, 71);
  for (const [k, c] of Object.entries(sim.CATEGORIES)) {
    assert.match(k, /^[A-Z]{3}-\w{3}-(CA|FO)$/);
    assert.deepStrictEqual([c.weights.length, c.goneByDecile.length, c.coverageByDecile.length], [sim.FEATURES.length, 10, 10], k);
    assert.ok([...c.weights, ...c.goneByDecile, ...c.coverageByDecile].every(Number.isFinite), k);
    assert.ok(c.minWindowH <= c.thresholdH && c.thresholdH <= c.maxWindowH && c.regularLines <= c.pilots, k);
  }
});

test('holiday weights count in December only', () => {
  const trips = [trip('A', 0, 3, 15, { features: { 'Christmas Day': true, 'weekend day': 1 } })], c = cat({ weights: weights({ 'Christmas Day': -2, 'weekend day': -1 }) });
  assert.strictEqual(setup(trips, [], { category: c, december: true }).score[0], -3);
  assert.strictEqual(setup(trips, [], { category: c }).score[0], -1);
});

test('Avoid takes trips away; denied when no complete line stays possible', () => {
  const trips = four().concat(trip('E', 22, 3, 15));
  const m = run(trips, [{ n: 1, kind: 'avoid', fits: only('D') }, { n: 2, kind: 'avoid', fits: only('A') }]);
  assert.deepStrictEqual([ids(m), said(m)], [['A', 'B', 'C', 'E'], ['honored', 'denied']]);
});

test('a lower Avoid is still looked at after a denied one', () => {
  const m = run(four().concat(trip('E', 22, 3, 15)), [{ n: 1, kind: 'avoid', fits: only('A') }, { n: 2, kind: 'avoid', fits: only('D') }]);
  assert.deepStrictEqual([ids(m), said(m)], [['A', 'B', 'C', 'E'], ['denied', 'honored']]);
});

test('Prefer Off: each date on its own, from left to right', () => {
  const m = run(four().concat(trip('E', 22, 3, 15)), [off(1, [21, 0, 24])]);
  assert.deepStrictEqual([ids(m), plain(m.lines[0].kept), plain(m.lines[0].denied), said(m)], [['A', 'B', 'C', 'E'], [21], [0, 24], ['partly']]);
});

test('Prefer Off, All or Nothing: one date that can\'t be off, none is', () => {
  const m = run(four().concat(trip('E', 22, 3, 15)), [off(1, [21, 0], { allOrNothing: true })]);
  assert.deepStrictEqual([plain(m.lines[0].kept), said(m)], [[], ['denied']]);
});

test('Award: the first line first, "PBS filled this in" for the rest', () => {
  const m = run(four(), [{ n: 1, kind: 'award', fits: only('C') }, { n: 2, kind: 'award', fits: only('A', 'C') }]);
  assert.deepStrictEqual([from(m, 1), from(m, 2), from(m, 'pbs'), said(m)], [['C'], ['A'], ['B', 'D'], ['awarded', 'awarded']]);
});

test('Award: no trip that leaves no complete line, nothing for a trip that is gone, nothing after the line is full', () => {
  const trips = four().concat(trip('X', 1, 25, 50));            // 50 h that go with no other trip
  const m = run(trips, [{ n: 1, kind: 'award', fits: only('X') }, { n: 2, kind: 'award', fits: only('nowhere') }, { n: 3, kind: 'award', fits: () => true }, { n: 4, kind: 'award', fits: () => true }]);
  assert.deepStrictEqual([ids(m), said(m)], [['A', 'B', 'C', 'D'], ['no fit', 'gone', 'awarded', 'not reached']]);
});

test('equal trips come in random order, (Ordered) in the given one, Limit is kept', () => {
  const same = Array.from({ length: 6 }, (_, i) => trip('S' + i, 0, 3, 15)), trips = same.concat(four().slice(1), trip('E', 22, 3, 15));
  const first = new Set(months(setup(trips, [{ n: 1, kind: 'award', fits: (t) => /^S/.test(t.id) }]), 60).map((m) => from(m, 1).join()));
  assert.strictEqual(first.size, 6);
  for (const m of months(setup(trips, [{ n: 1, kind: 'award', fits: only('S1', 'S4', 'S3'), ordered: ['S4', 'S1', 'S3'] }]), 20)) assert.deepStrictEqual(from(m, 1), ['S4']);
  for (const m of months(setup(trips, [{ n: 1, kind: 'award', fits: () => true, limit: 2 }]), 20)) assert.strictEqual(from(m, 1).length, 2);
});

test('Limit is for its own line: a later line may add more of the same (handbook, Limit on Award Pairings)', () => {
  const m = run(four(), [{ n: 1, kind: 'award', fits: only('A', 'B', 'C', 'D'), limit: 1 }, { n: 2, kind: 'award', fits: only('A', 'B', 'C', 'D'), limit: 1 }]);
  assert.deepStrictEqual([from(m, 1).length, from(m, 2).length], [1, 1]);
});

test('an Avoid below an Award takes back nothing', () => {
  const m = run(four().concat(trip('E', 22, 3, 15)), [{ n: 1, kind: 'award', fits: only('D') }, { n: 2, kind: 'avoid', fits: only('D', 'E') }]);
  assert.deepStrictEqual([from(m, 1), said(m)], [['D'], ['awarded', 'honored']]);
});

test('credit already on the line and only the credit inside the period count', () => {
  const m = run(four(), [], { credit: 30 * H });
  assert.strictEqual(m.trips.length, 2);
  const last = trip('Z', 29, 4, 20, { credit: 15 * H });        // 20 h, 15 of them in this period
  assert.strictEqual(run(four().slice(0, 3).concat(last), []).credit, 60 * H);
});

test('rest at base: 12 hours, 18 after an ocean trip', () => {
  const next = (rest, free) => run([trip('A', 0, 3, 30, { rest: rest * H }), trip('B', 3, 3, 30, { start: 2 * D + (18 + free) * H })], []).full;
  assert.deepStrictEqual([next(12, 11.9), next(12, 12), next(18, 17.9), next(18, 18)], [false, true, false, true]);
});

test('before a day off only the release counts, around work the rest', () => {
  const day = (work, start) => run(four(), [], { taken: [{ start, end: 4 * D, work }] }).full;
  assert.deepStrictEqual([day(false, 2 * D + 18 * H), day(false, 2 * D + 17 * H), day(true, 3 * D), day(true, 3 * D + 6 * H)], [true, false, false, true]);
});

test('Minimum Base Layover: kept between trips, denied when it leaves no line', () => {
  const close = [trip('A', 0, 3, 20), trip('B', 3, 3, 20), trip('C', 6, 3, 20)], apart = trip('D', 8, 3, 20), apart2 = trip('E', 14, 3, 20);
  const set = (h) => ({ n: 1, kind: 'set', cond: 'min-base-layover', value: h * H });
  for (const m of months(setup(close.concat(apart, apart2), [set(30)]), 20)) m.trips.slice(1).forEach((x, i) => assert.ok(x.trip.start - m.trips[i].trip.end >= 30 * H));
  assert.deepStrictEqual(said(run(close, [set(30)])), ['denied']);
  assert.deepStrictEqual(ids(run(close, [set(30)])), ['A', 'B', 'C']);
});

test('Minimum, Maximum and Mid Credit Window', () => {
  const at = (cond) => { const s = setup(big(), cond ? [{ n: 1, kind: 'set', cond }] : [], { alv: 71 * H }); return months(s, 40).map((m) => m.credit / H); };
  assert.ok(at('min-credit-window').every((c) => c >= 60 && c <= 71));
  assert.ok(at('max-credit-window').every((c) => c >= 71 && c <= 80) && at('max-credit-window').some((c) => c > 78));
  assert.ok(at('mid-credit-window').every((c) => c >= 66 && c <= 76));
  const m = run(four(), [{ n: 1, kind: 'set', cond: 'max-credit-window' }], { alv: 71 * H });
  assert.deepStrictEqual([said(m), m.credit], [['denied'], 60 * H]);
});

test('a Set Condition the engine doesn\'t do is named', () => {
  const m = run(four(), [{ n: 1, kind: 'set', cond: 'pattern', name: 'Pattern' }]);
  assert.deepStrictEqual([m.full, m.lines[0].state, m.lines[0].name], [true, 'skipped', 'Pattern']);
});

test('Else Start Next Bid Group and Clear Schedule: on to the next group', () => {
  const trips = four(), groups = (first) => [first, { lines: [{ n: 9, kind: 'award', fits: only('B') }] }];
  const go = (first) => { const m = sim.run(sim.setup({ trips, groups: groups(first), category: cat(), rank: 1 }), 1); return [m.group, from(m, 9).join()]; };
  assert.deepStrictEqual(go({ lines: [{ n: 1, kind: 'avoid', fits: only('A'), esn: true }] }), [1, 'B']);
  assert.deepStrictEqual(go({ lines: [off(1, [30, 0], { esn: true })] }), [1, 'B']);
  assert.deepStrictEqual(go({ lines: [{ n: 1, kind: 'avoid', fits: only('A') }] }), [0, '']);
  // Clear Schedule: only trips its Award lines ask for, and nothing denied
  assert.deepStrictEqual(go({ cssn: true, lines: [{ n: 1, kind: 'award', fits: only('A', 'B', 'C') }] }), [1, 'B']);
  assert.deepStrictEqual(go({ cssn: true, lines: [{ n: 1, kind: 'award', fits: () => true }] }), [0, '']);
  const r = sim.run(sim.setup({ trips, groups: [{ cssn: true, lines: [] }, { type: 'reserve', lines: [] }], category: cat(), rank: 1 }), 1);
  assert.deepStrictEqual([r.full, r.reserve], [false, true]);
});

test('after the last group PBS builds a line itself; without a complete line it says so', () => {
  const m = run(four(), [{ n: 1, kind: 'avoid', fits: only('A'), esn: true }]);
  assert.deepStrictEqual([m.full, m.group, ids(m)], [true, -1, ['A', 'B', 'C', 'D']]);
  assert.strictEqual(run(four().slice(1), []).full, false);
});

// The table of reachable credits against trying every combination
test('"complete line possible" is right to the minute', () => {
  const rnd = sim.random(3), pick = (n) => Math.floor(rnd() * n);
  for (let round = 0; round < 300; round++) {
    const trips = Array.from({ length: 9 }, (_, i) => trip('T' + i, pick(26), 1 + pick(5), 0, { credit: 300 + pick(1500) }));
    const lo = 2400 + pick(2400), hi = lo + pick(40);
    let found = false;
    for (let set = 0; set < 512 && !found; set++) {
      const got = trips.filter((_, i) => set & (1 << i)).sort((a, b) => a.start - b.start), sum = got.reduce((a, t) => a + t.credit, 0);
      found = sum >= lo && sum <= hi && got.every((t, i) => !i || t.start >= got[i - 1].end + 720);
    }
    const m = run(trips, [], { window: { lo, th: lo, hi } }, round + 1);
    assert.strictEqual(m.full, found);
    if (found) assert.ok(m.credit >= lo && m.credit <= hi);
  }
});

test('how often, as a word', () => {
  const x = (...list) => ({ trips: list.map((id) => ({ trip: { id } })) });
  const t = sim.tally([x('A', 'B'), x('A'), x('A', 'B'), x('A', 'C'), x('C')].concat(Array(5).fill(x('A'))));
  assert.deepStrictEqual(['A', 'B', 'C'].map((k) => Math.round(100 * t[k])), [90, 20, 20]);
  assert.deepStrictEqual([0.75, 0.74, 0.25, 0.24].map(sim.often), ['often', 'sometimes', 'sometimes', 'rarely']);
});
