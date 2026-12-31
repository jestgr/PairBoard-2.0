'use strict';

// PB.simNumbers: a new block each month (scripts/sim_numbers.js) must fit the app, or this says what doesn't.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { PB, load, between, plain } = require('./sim_page.js');
const N = PB.simNumbers;

function page() {
  const c = load();
  vm.runInContext('// ' + between('// SIMULATE MY MONTH, THE INPUT', '// ── end of SIMULATE MY MONTH, THE INPUT ──'), c);
  return c;
}

test('every factor in the numbers is one the app knows', () => {
  assert.deepStrictEqual(N.factors.filter((f) => !(f in page().SIM_FACTORS)), [], 'the engine leaves these out: give them a function in SIM_FACTORS');
});

test('the numbers are complete: a weight for each factor, curves that rise, the rules in minutes', () => {
  assert.ok(N.version >= 1 && N.months.length);
  for (const [name, w] of Object.entries(N.weights)) {
    assert.match(name, /^([A-Z]{3}-\w{3}-(CA|FO)|\w{3})$/);
    assert.ok(w.f.length === N.factors.length && w.f.every(Number.isFinite) && Object.values(w.city).every(Number.isFinite), name);
  }
  for (const k of ['place', 'need', 'awardShown']) N[k].forEach((p, i) => assert.ok(!i || (p[0] > N[k][i - 1][0] && p[1] >= N[k][i - 1][1]), k));
  assert.deepStrictEqual([N.dayChance.b.length, N.dayChance.christmas.length], [9, 2]);
  assert.ok(['freeInRowMin', 'within', 'dutyMin', 'dutyWithin', 'flightMin', 'flightWithin'].every((k) => N.legal[k] > 1000));
});

test('a trip by its factors', () => {
  const leg = (depCity, arrCity, more) => Object.assign({ depCity, arrCity }, more), c = page();
  const p = { days: 3, ci: 5 * 60 + 30, creditHours: 15, payTL: 18, tafbHours: 53, containsRedeye: true, layovers: [{ durationMins: 660 }, { durationMins: 1500 }],
    tripDays: [{ legs: [leg('LGA', 'BOS'), leg('BOS', 'MIA')] }, { legs: [leg('MIA', 'SAN')] }, { legs: [leg('SAN', 'JFK', { isDH: true })] }] };
  assert.deepStrictEqual(plain(c.simFactors(p, '2026-12-25', '2026-12-26', 'JFK')), { Fri: 1, Sat: 1, Sun: 1, '25 Dec': 1, 'pay/day': 6, 'total pay': 1.8, 'extra pay': 3, 'credit/day': 5,
    'credit/time away': 150 / 53, 'report <6': 1, 'back <11': 1, 'commutable home': 1, 'legs/day': 4 / 3, 'most legs in a day': 2, 'one-leg day': 1, 'deadhead last': 1, 'layover <12h': 1, 'layover 20-28h': 1,
    'hours/layover': 1.8, 'red-eye': 1, 'over month end': 1, 'other airport': 1 });
});

test('the script puts a new file in and leaves the rest alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-numbers-'));
  try {
    fs.mkdirSync(dir + '/scripts');
    fs.copyFileSync(path.join(__dirname, '../../scripts/sim_numbers.js'), dir + '/scripts/sim_numbers.js');
    fs.writeFileSync(dir + '/index.html', 'before\n/* PB.simNumbers: start */\nold\n/* PB.simNumbers: end */\nafter\n');
    fs.writeFileSync(dir + '/n.json', JSON.stringify(Object.assign({}, N, { version: 7 })));
    execFileSync('node', [dir + '/scripts/sim_numbers.js', dir + '/n.json']);
    const out = fs.readFileSync(dir + '/index.html', 'utf8'), box = {};
    assert.ok(out.startsWith('before\n') && out.endsWith('end */\nafter\n') && !out.includes('old'));
    new Function('PB', out.slice(out.indexOf('/*'), out.lastIndexOf('*/') + 2))(box);
    assert.deepStrictEqual(plain(box.simNumbers), Object.assign(plain(N), { version: 7 }));
  } finally { fs.rmSync(dir, { recursive: true }); }
});
