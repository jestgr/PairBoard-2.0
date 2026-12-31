'use strict';

// Only legal months: FAR 117 in PB.sim (31 hours free in 168 before every report, 60 hours of flight duty in 168, 100 flight hours in 672).

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { between, load, plain, sim, H, D, trip, cat, setup, months, ids } = require('./sim_page.js');

// A one-day trip a day, 08:00 to 18:00, flight duty 9 h, 5 h of flying and credit
const day = (d, more) => trip('d' + d + (more && more.id || ''), d, 1, 5, Object.assign({ duties: [{ a: 0, b: 10 * H, fdp: 9 * H, blk: 5 * H }] }, more && more.trip));
const daily = () => Array.from({ length: 31 }, (_, d) => day(d));
const run = (list) => { let n = 0, most = 0, last = -9; list.sort((a, b) => a - b).forEach((d) => { n = d === last + 1 ? n + 1 : 1; last = d; most = Math.max(most, n); }); return most; };

test('a trip a day: never eleven days in a row, and every month legal and complete', () => {
  const s = setup(daily().concat(daily().map((t) => Object.assign({}, t, { id: t.id + 'b' }))), [], { category: cat({ minWindowH: 60, thresholdH: 70, maxWindowH: 80 }) });
  for (const m of months(s, 200)) {
    assert.ok(m.full);
    assert.ok(run(m.trips.map((x) => x.trip.day)) <= 6, ids(m).join(' '));       // six days, then 38 hours free
    const f = sim.legal(m.trips.map((x) => x.trip));
    assert.ok(f.ok && f.rest >= 31 * H, String(f.rest / H));
  }
});

// Eleven days: five a day, one long layover, five a day
const eleven = (layover) => {
  const first = [0, 1, 2, 3, 4].map((d) => ({ a: d * D, b: d * D + 10 * H, fdp: 5 * H, blk: 4 * H })), from = first[4].b + layover;
  return trip('X', 0, 11, 60, { end: 8 * H + from + 4 * D + 10 * H, duties: first.concat([0, 1, 2, 3, 4].map((d) => ({ a: from + d * D, b: from + d * D + 10 * H, fdp: 5 * H, blk: 4 * H }))) });
};
test('a layover of 31 hours makes a long stretch legal, 30:30 does not', () => {
  assert.deepStrictEqual([31 * H, 30 * H + 30].map((l) => sim.legal([eleven(l)]).ok), [true, false]);
  assert.deepStrictEqual([31 * H, 30 * H + 30].map((l) => sim.run(setup([eleven(l)], []), 1).full), [true, false]);
});

test('60 hours of flight duty in 168: 60 is fine, a minute more is not', () => {
  const week = (fdp) => [0, 1, 2, 4, 5].map((d) => day(d, { trip: { duties: [{ a: 0, b: 13 * H, fdp, blk: 5 * H }] } }));
  assert.deepStrictEqual([sim.legal(week(12 * H)).ok, sim.legal(week(12 * H + 1)).ok], [true, false]);
});

test('100 flight hours in 672', () => {
  const four = (blk) => [0, 1, 2, 3, 7, 8, 9, 10, 14, 15, 16, 17].map((d) => day(d, { trip: { duties: [{ a: 0, b: 11 * H, fdp: 10 * H, blk }] } }));
  assert.deepStrictEqual([sim.legal(four(500)).ok, sim.legal(four(501)).ok], [true, false]);
});

test('a deadhead is duty, but a duty with only a deadhead is no flight duty period', () => {
  const dh = { duties: [{ a: 0, b: 10 * H, fdp: 0, blk: 0 }] }, week = [0, 1, 2, 3, 4, 5, 6].map((d) => day(d, { trip: dh }));
  assert.strictEqual(sim.legal(week).ok, true);
  assert.strictEqual(sim.legal(week.concat(day(7))).ok, false);
});

test('trips already on the line count, and days on duty without known hours', () => {
  const taken = Array.from({ length: 5 }, (_, d) => ({ start: d * D + 8 * H, end: d * D + 18 * H, work: true, duties: [{ a: 0, b: 10 * H, fdp: 9 * H, blk: 5 * H }] }));
  assert.deepStrictEqual([5, 6, 7].map((d) => sim.legal([day(d)], taken).ok), [true, true, true]);
  assert.strictEqual(sim.legal([day(5), day(6)], taken).ok, false);
  const other = [{ start: 0, end: 6 * D, duty: true }];
  assert.deepStrictEqual([sim.legal([day(6)], other).ok, sim.legal([day(7)], other).ok], [false, true]);
  assert.strictEqual(sim.legal([day(6)], [{ start: 0, end: 6 * D }]).ok, true);        // vacation is free
});

test('the least rest and the report after it; a trip without known duty times is named', () => {
  const f = sim.legal([day(0), day(1), day(9)]);
  assert.deepStrictEqual([f.ok, f.rest, f.at, f.unknown.length], [true, 6 * D, D + 8 * H, 0]);
  assert.deepStrictEqual([...sim.legal([day(0), trip('Q', 3, 2, 10)]).unknown], ['Q']);
});

// ---- the duty times out of the package ----
function page() {
  const c = load();
  for (const f of ['faceClock', 'faceMins']) vm.runInContext(between('function ' + f + '(', '\n}\n') + '\n}\n', c);
  vm.runInContext('// ' + between('// SIMULATE MY MONTH, THE INPUT', '// ── end of SIMULATE MY MONTH, THE INPUT ──'), c);
  return c;
}
const leg = (depTime, arrTime, block, more) => Object.assign({ depTime, arrTime, block, isDH: false, isGround: false }, more);
test('duty times: report to release as printed; together they are the time away from base', () => {
  const p = { tafbHours: 1 + 3 + 0.5 + 12 + 1 + 4 + 2 + 1.5 + 0.5, tripDays: [
    { restTime: '12.00', legs: [leg('0800', '1100', '3.00', { blkMax: '4.00/13.00', fdpMax: '4.00/12.00' })] },
    { legs: [leg('0030', '0430', '4.00'), leg('0630', '0800', '1.30', { isDH: true, blkMax: '5.00/9.00', fdpMax: '8.30/12.00' })] }] };
  assert.deepStrictEqual(plain(page().simDuties(p)), [{ a: 0, b: 270, fdp: 240, blk: 180 }, { a: 990, b: 1530, fdp: 300, blk: 240 }]);
  // nothing printed: the same from the legs
  p.tripDays.forEach((d) => d.legs.forEach((l) => { delete l.blkMax; delete l.fdpMax; }));
  assert.deepStrictEqual(plain(page().simDuties(p)), [{ a: 0, b: 270, fdp: 240, blk: 180 }, { a: 990, b: 1530, fdp: 300, blk: 240 }]);
  // half an hour more away: spread over both duties. A rest that isn't there: not known
  p.tafbHours += 0.5;
  assert.deepStrictEqual(plain(page().simDuties(p).map((d) => d.b - d.a)), [285, 555]);
  p.tripDays[0].restTime = null;
  assert.strictEqual(page().simDuties(p), null);
});
