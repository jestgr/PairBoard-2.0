'use strict';

// The first start after the update from v2.0.32, with what that version saved for FAR 117 (a RAP among it).

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const leg = (depApt, arrApt, depLocal, arrLocal, blockMins, isDH) => ({ depApt, arrApt, depLocal, arrLocal, blockMins, isDH, depZ: depLocal + 300, arrZ: arrLocal + 300, depOffset: -300, arrOffset: -300 });
const v2032 = (o) => ({ aptZones: {}, reportRaw: '0800', reportMins: 480, depApt: 'ATL', segments: 2, crewType: '2pilot', restClass: '1', baseCity: 'ATL', dutyDate: '2026-12-24',
  tzMode: 'auto', tzManualZone: '', legs: [leg('ATL', 'MCO', 540, 630, 90, false), leg('MCO', 'ATL', 720, 810, 90, true)], rapEnabled: true, rapStartRaw: '0300',
  latt: { blockRaw: '1:30', taxiOutRaw: '15', taxiInRaw: '8' }, ...o });

test('a good RAP start: the same limit as before the update', () => {
  const p = openPage(v2032(), NOW);
  assert.match(text(p.results()), /RAP limit \(§117\.21\) 00:00Z \(19:00L ATL\)/);
  const r = p.latt();
  assert.deepStrictEqual([r.LLBI_Z, r.PUSH_Z, r.LATT_Z], [1440, 1350, null]);
  assert.deepStrictEqual(p.errors, []);
});

test('a RAP without a start (v2.0.32 gave a normal limit): no limit after the update, and the way out works', () => {
  const p = openPage(v2032({ rapStartRaw: '' }), NOW);
  assert.match(text(p.results()), /Enter the RAP start/);
  assert.doesNotMatch(text(p.results()), /Max FDP/);
  const e = p.el('f117-rap-start'); e.value = '0300'; e.fire('input'); e.fire('blur');
  assert.strictEqual(p.calc().llbiZ, 1440);
});

test('new switches are off, and nothing saved is lost', () => {
  const p = openPage(v2032({ rapEnabled: false }), NOW);
  p.calc();
  p.legs();
  const { segmentsTyped, notAcclimated, latt, legs, ...rest } = p.saved(), before = v2032({ rapEnabled: false });
  assert.deepStrictEqual([segmentsTyped, notAcclimated, latt], [false, false, { leg: null, flightRaw: '', blockRaw: '', blockTyped: false, taxiOutRaw: '15', taxiInRaw: '8' }]);   // the block comes from the leg
  delete before.latt; delete before.legs; before.segments = 1;      // the trailing deadhead was marked again: it doesn't count
  assert.deepStrictEqual(rest, before);
  assert.deepStrictEqual(legs.map((l) => [l.depApt, l.isDH]), [['ATL', false], ['MCO', true]]);
});
