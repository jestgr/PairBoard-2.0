'use strict';

// PB.sim: one month built as PBS does. Every rule on a made-up package.

const test = require('node:test');
const assert = require('node:assert');
const { PB, sim, H, D, weekend, trip, cat, taste, setup, run, months, ids, from, said, only, off, plain } = require('./sim_page.js');

// Four trips of 15 h, a week apart: together exactly the 60 h of a line
const four = () => [trip('A', 0, 3, 15), trip('B', 7, 3, 15), trip('C', 14, 3, 15), trip('D', 21, 3, 15)];
// A month with something every day: 1 to 4 days, 5 to 6 h a day
const big = () => { const out = []; for (let d = 0; d < 28; d++) for (let n = 1; n <= 4; n++) for (let k = 0; k < 4; k++) if (d + n <= 31) out.push(trip(d + '-' + n + '-' + k, d, n, n * (5 + k / 4))); return out; };

test('the same seed gives the same month, another seed another one', () => {
  const s = setup(big(), [off(1, [5, 6]), { n: 2, kind: 'award', fits: (t) => t.days === 3 }], { crew: undefined, rank: 10, category: crewCat() });
  assert.deepStrictEqual(plain(sim.run(s, 5)), plain(sim.run(s, 5)));
  assert.deepStrictEqual(plain(sim.run(setup(big(), [off(1, [5, 6]), { n: 2, kind: 'award', fits: (t) => t.days === 3 }], { crew: undefined, rank: 10, category: crewCat() }), 5)), plain(sim.run(s, 5)));
  assert.notDeepStrictEqual(ids(sim.run(s, 5)), ids(sim.run(s, 6)));
});

test('every month: credit in the window, stops at the threshold, no overlap, rest kept', () => {
  const s = setup(big(), [off(1, [5, 6, 12, 13]), { n: 2, kind: 'avoid', fits: (t) => t.days === 1 }, { n: 3, kind: 'award', fits: (t) => t.days === 4 }], { category: crewCat({ thresholdH: 70 }), crew: undefined, rank: 60 });
  for (const m of months(s, 60)) {
    assert.ok(m.full && m.credit >= 60 * H && m.credit <= 80 * H);
    assert.strictEqual(m.credit, m.trips.reduce((a, x) => a + x.trip.credit, 0));
    m.trips.slice(1).forEach((x, i) => assert.ok(x.trip.start >= m.trips[i].trip.end + m.trips[i].trip.rest));
    const largest = Math.max(...m.trips.map((x) => x.trip.credit));
    assert.ok(m.credit - largest < 70 * H, 'a trip was added after the threshold');
  }
});

// ---- the category before this pilot ----
// 86 pilots: the made-up month has 86 lines' worth of credit
const crewCat = (more) => cat(Object.assign({ pilots: 107, regularLines: 86 }, more));
const crewOf = (trips, more) => sim.crew(trips, crewCat(more), { first: 0, days: 31 });
const turn = (crew, rank, lines) => setup(null, lines, { crew, rank, category: crewCat() });

test('a draw: everyone\'s trips fit together, rest and the legal limits kept; the same draw every time', () => {
  const day = big().map((t) => Object.assign(t, { duties: Array.from({ length: t.days }, (_, i) => ({ a: i * D, b: i * D + 10 * H, fdp: 9 * H, blk: 5 * H })) }));
  const c = crewOf(day), by = {};
  for (let k = 0; k < 5; k++) {
    sim.draw(c, k).forEach((p, j) => { if (p < 1) (by[k + '/' + p] = by[k + '/' + p] || []).push(c.trips[j]); });
  }
  assert.ok(Object.keys(by).length >= 5 * 80);
  for (const mine of Object.values(by)) {
    mine.slice(1).forEach((t, i) => assert.ok(t.start >= mine[i].end + mine[i].rest));
    assert.ok(sim.legal(mine).ok);
  }
  assert.deepStrictEqual([...sim.draw(crewOf(day), 3)], [...c.draws[3]]);
  assert.notDeepStrictEqual([...c.draws[2]], [...c.draws[3]]);
  // a few pilots at a time is the same draw
  const slow = crewOf(day), work = sim.drawing(slow, 3); let steps = 1;
  while (!work.step(3)) steps++;
  assert.deepStrictEqual([steps, [...slow.draws[3]]], [29, [...c.draws[3]]]);
});

test('what the category likes goes first: a junior pilot gets more of the rest', () => {
  const c = crewOf(big(), { taste: taste({ 'weekend day': -2 }) });
  const days = (rank) => { let n = 0; const s = turn(c, rank); months(s, 40).forEach((m) => m.trips.forEach((x) => { n += x.trip.features['weekend day']; })); return n / 40; };
  const senior = days(2), middle = days(45), junior = days(86);
  assert.ok(senior < middle && middle < junior, [senior, middle, junior].join(' '));
});

test('one draw answers every seniority: what is open for a junior was open for a senior, and pressure = open trips / pilots left', () => {
  const c = crewOf(big()), went = sim.draw(c, 0), on = (q) => c.byDay[12].filter((j) => went[j] >= q).length;
  assert.ok(on(0.9) < on(0.5) && on(0.5) < on(0));
  assert.ok(Math.abs(sim.pressure(c, 0, 0.5)[12] - on(0.5) / 43) < 1e-9);
  assert.strictEqual(c.draws.length, 1);
  turn(c, 5); turn(c, 80);
  assert.strictEqual(c.draws.length, 1);
});

// Nobody wants the 20th: 60 trips on it, 86 pilots
const holiday = () => big().filter((t) => t.day + t.days <= 19 || t.day > 19).concat(Array.from({ length: 60 }, (_, i) => trip('H' + i, 19, 1, 5, { features: { xmas: 1 } })));
test('a day nobody wants is forced on the junior, never on the senior, and says so', () => {
  const c = crewOf(holiday(), { taste: taste({ xmas: -9 }) }), lines = [off(1, [19])];
  const at = (rank) => { const s = turn(c, rank, lines), all = months(s, 40); return { forced: all.filter((m) => m.trips.some((x) => x.line === 'forced' && x.day === 19)), all }; };
  assert.strictEqual(at(5).forced.length, 0);
  assert.ok(at(5).all.every((m) => said(m)[0] === 'honored'));
  const junior = at(86);
  assert.ok(junior.forced.length > 20, String(junior.forced.length));
  for (const m of junior.forced) {
    const x = m.trips.find((y) => y.line === 'forced');
    assert.ok(/^H/.test(x.trip.id) && m.full);
    assert.deepStrictEqual([said(m)[0], plain(m.lines[0].forced), plain(m.lines[0].denied)], ['denied', [19], [19]]);
  }
});

test('from the slider to the place among the regular lines', () => {
  const c = { pilots: 150, regularLines: 100 }, at = (r) => Math.round(1000 * sim.placeOf(c, r)) / 1000;
  assert.deepStrictEqual([at(25), at(50), at(75), at(100), at(125), at(150)], [0.22, 0.43, 0.64, 0.83, 0.91, 0.99]);
  assert.strictEqual(sim.placeOf({ pilots: 100, regularLines: 100 }, 100), 0.83);
});

test('what a category likes: its own, else the other seat, else the aircraft, else the aircraft of its kind', () => {
  const W = PB.simNumbers.weights, f = PB.simNumbers.factors[0], own = (k) => W[k].f[0];
  assert.strictEqual(sim.taste('NYC-73N-FO').f[f], own('NYC-73N-FO'));
  assert.strictEqual(W['SLC-717-CA'], undefined);
  assert.strictEqual(sim.taste('SLC-717-CA').f[f], own('717'));
  const missing = Object.keys(W).find((k) => k.length > 3 && !W[k.replace(/CA$|FO$/, (x) => (x === 'CA' ? 'FO' : 'CA'))]);
  if (missing) assert.strictEqual(sim.taste(missing.replace(/CA$|FO$/, (x) => (x === 'CA' ? 'FO' : 'CA'))).f[f], own(missing));
  const mean = (list) => list.reduce((a, k) => a + own(k), 0) / list.length;
  assert.ok(Math.abs(sim.taste('NYC-999-CA', true).f[f] - mean(['330', '350', '765', '7ER'])) < 1e-9);
  assert.ok(Math.abs(sim.taste('NYC-999-CA', false).f[f] - mean(['220', '320', '717', '73N'])) < 1e-9);
});

test('a score: factors times weights, each layover city once; a factor the trip doesn\'t have adds nothing', () => {
  const like = { f: { a: 2, b: -1, unknown: 5 }, city: { BOS: 0.5, MIA: -0.25 } }, t = trip('A', 0, 3, 15, { features: { a: 1.5, b: 2 }, cities: ['BOS', 'BOS', 'MIA', 'XXX'] });
  assert.strictEqual(crewOf([t], { taste: like }).score[0], 3 - 2 + 0.5 - 0.25);
});

test('above the regular lines: position past 1', () => {
  assert.ok(sim.position(cat(), 20) <= 1 && sim.position(cat(), 21) > 1);
});

test('regular lines and windows: 71 categories; one that isn\'t known gets the average of its seat', () => {
  assert.strictEqual(Object.keys(sim.CATEGORIES).length, 71);
  for (const k of Object.keys(sim.CATEGORIES)) {
    const c = sim.category(k);
    assert.match(k, /^[A-Z]{3}-\w{3}-(CA|FO)$/);
    assert.ok(c.known && c.minWindowH <= c.thresholdH && c.thresholdH <= c.maxWindowH && c.regularLines <= c.pilots, k);
  }
  const c = sim.category('BOS-220-CA'), ca = Object.keys(sim.CATEGORIES).filter((k) => /CA$/.test(k));
  assert.ok(!c.known && Math.abs(c.minWindowH - ca.reduce((a, k) => a + sim.category(k).minWindowH, 0) / ca.length) < 1e-9);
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

// Four trips of a day; off, avoid and award lines, and what 4 made-up months say about them
const outcome = (lines, list, more) => {
  const trips = [1, 2, 3, 4].map((d) => trip(d, d, 1, 5)), s = setup(trips, lines, more), byId = Object.fromEntries(trips.map((t) => [t.id, t]));
  return sim.outcome(s, list.map((m, i) => Object.assign({ full: true, group: 0, seed: i + 1, lines: [] }, m, { trips: (m.ids || []).map((id) => ({ trip: byId[id], line: 'pbs' })) })));
};
const share = (o) => o.lines.map((l) => l.share);

test('share: the asked days that are off, the months with such a trip, how often an Avoid is honored', () => {
  const st = (state) => [{ n: 1, kind: 'x', state }];
  assert.deepStrictEqual(share(outcome([off(1, [1, 2])], [{ ids: [1, 2], lines: st('denied') }, { ids: [1], lines: st('partly') }, { ids: [3], lines: st('honored') }, { ids: [2], lines: st('partly') }])), [0.5]);
  const award = [{ n: 1, kind: 'award', fits: (t) => t.id === '3' }], avoid = [{ n: 1, kind: 'avoid', fits: (t) => t.id === '3' }];
  // the trip can come from another line, or be filled in by PBS: the pilot has it
  assert.deepStrictEqual(share(outcome(award, [{ ids: [3], lines: st('gone') }, { ids: [1], lines: st('gone') }, { ids: [3], lines: st('awarded') }, { ids: [2], lines: st('no fit') }])), [0.5]);
  // a clean-up Avoid below the Award lines is honored although such a trip is there from above
  assert.deepStrictEqual(share(outcome(avoid, [{ ids: [3], lines: st('honored') }, { ids: [3], lines: st('honored') }])), [1]);
});

test('a line most months never get to has no share', () => {
  const a = [{ n: 1, kind: 'award', fits: () => true }], late = { lines: [{ n: 1, kind: 'award', state: 'not reached' }] }, read = { ids: [1], lines: [{ n: 1, kind: 'award', state: 'awarded' }] };
  assert.deepStrictEqual(share(outcome(a, [late, late, late, read])), [null]);
  assert.deepStrictEqual(share(outcome(a, [late, read, read, read])), [0.75]);
});

test('the typical month comes first, the odd one last, one that is not full never', () => {
  const m = (credit, more) => Object.assign({ credit }, more), o = outcome([], [m(6000), m(4500), m(4520), m(4540), m(4520, { full: false })]);
  assert.strictEqual(o.months.length, 4);
  assert.strictEqual(o.months[0].credit, 4540);
  assert.strictEqual(o.months[3].credit, 6000);
});

// A made-up crew whose draws are known: trip 1 always goes at 0.2, trip 2 never, trip 3 at 0.6 in half of the draws
const known = (first) => { const c = sim.crew([1, 2, 3].map((d) => trip(d, (first || 0) + d, 1, 5)), cat({ regularLines: 10 }), { first: first || 0, days: 5 }); for (let k = 0; k < sim.DRAWS; k++) c.draws[k] = Float64Array.of(0.2, 1, k % 2 ? 0.6 : 1); return c; };

test('a trip\'s chance: the part of the draws in which it is still open at that place', () => {
  const c = known(), at = (place) => [0, 1, 2].map((j) => sim.tripChance(c, j, place));
  assert.deepStrictEqual([at(0.1), at(0.3), at(0.7)], [[1, 1, 1], [0, 1, 1], [0, 1, 0.5]]);
});

test('a day\'s chance: the formula of the numbers, Christmas on its own curve', () => {
  const b = PB.simNumbers.dayChance.b, by = (v) => 1 / (1 + Math.exp(-v.reduce((a, x, i) => a + x * b[i], 0)));
  const near = (a, x) => assert.ok(Math.abs(a - x) < 1e-9, a + ' ' + x);
  // place 0.5 of 10 pilots: 5 left; day 2 has one open trip: pressure 0.2, day 0 none
  const plain = sim.dayChance(known(), 0.5); near(plain[0], by([1, 0.5])); near(plain[2], by([1, 0.5, 0.2]));
  // place 0.95: half a pilot left counts as one: pressure 1
  near(sim.dayChance(known(), 0.95)[2], by([1, 0.95, 1, 0.5, 0.3, 0.15]));
  const xmas = Date.UTC(2026, 11, 23) / 864e5, c = sim.dayChance(known(xmas), 0.95);
  near(c[2], by([1, 0.95, 1, 0.5, 0.3, 0.15, 1, 1, 0.4]));
});

test('an Award\'s share is shown corrected, the others as they are', () => {
  const o = outcome([{ n: 1, kind: 'award', fits: () => true }, off(2, [9])], [{ ids: [1], lines: [{ n: 1, state: 'awarded' }, { n: 2, state: 'honored' }] }]);
  assert.deepStrictEqual(o.lines.map((l) => [l.share, l.shown]), [[1, 0.93], [1, 1]]);
});

test('the dot: one scale from red to green, the percentage to 5', () => {
  const c = PB.chance;
  assert.deepStrictEqual([0, 0.5, 1].map(c.color), ['rgb(196,32,38)', 'rgb(240,190,50)', 'rgb(22,130,72)']);
  assert.notStrictEqual(c.color(0.6), c.color(0.65));
  assert.deepStrictEqual([0.01, 0.31, 0.68, 0.99].map(c.percent), ['less than 5 %', 'about 30 %', 'about 70 %', 'more than 95 %']);
  assert.deepStrictEqual([0.01, 0.3, 0.99].map(c.months), ['hardly any month', 'about 3 of 10 months', 'nearly every month']);
});
