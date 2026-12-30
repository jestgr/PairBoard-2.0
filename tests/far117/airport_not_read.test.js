'use strict';

// A flight line with an airport that can't be read is still a leg: it counts, it is said, nothing is guessed. Made-up duties.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const fill = (p, id, v) => { const e = p.el(id); e.value = v; e.fire('change'); };
const ONE = 'DL9001 : ATL-MCO\nDep- 0900 24DEC  Arr- 1030 24DEC  Blk- 1:30\n', LAST = 'DL9003 : LGA-ATL\nDep- 1500 24DEC  Arr- 1630 24DEC  Blk- 1:30\n';
const TIMES = '\nDep- 1200 24DEC  Arr- 1410 24DEC  Blk- 2:10';
const pasted = (t) => { const p = openPage(null, NOW); p.paste(t); return p; };
const trip = (middle) => pasted('Rpt- 0800 24DEC\n' + ONE + middle + '\n' + LAST);
const leg = (p) => p.whole().split('Imported legs')[1].split('id="f117-clear-legs"')[0];
const at = (z) => { const m = (z - 300 + 2880) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

test('3 legs, one with a misread airport: 3 segments, 13:00; said by the result and on the leg, no question about its time zone', () => {
  for (const [line, name] of [['DL9002 : MC0-LGA', 'MC0–LGA'], ['DL9002: MC0LGA', 'MC0–LGA'], ['DL9002 MC0-LGA', 'MC0–LGA'], ['&) DL9002 : MCO–L6A', 'MCO–L6A'], ['DL 9002 : M|O-LGA', 'M|O–LGA'], ['DL9002 MC0 LGA', 'MC0–LGA'], ['DL9002 : MCO-LG', 'MCO–LG'], ['DL9OO2 : MC0-L6A', 'MC0–L6A']]) {
    const p = trip(line + TIMES), say = 'DL9002 ' + name + ': airport not read. Check it or take it out.';
    assert.deepStrictEqual([p.saved().legs.length, p.saved().segments], [3, 3], line);
    assert.match(text(p.results()), /Max FDP 13:00/);
    assert.ok(text(p.results()).includes(say), line);
    assert.ok(text(leg(p)).includes(say), line);
    assert.ok(!p.ask(), 'no question');
  }
  const none = trip('DL9002 : MC0-LGA');
  assert.match(text(none.results()), /DL9002 MC0–LGA: airport not read, no times read\. Check it or take it out\./);
});

test('not a flight line: no leg', () => {
  for (const m of ['Ph 555-1234', 'PH 555-1234', 'Eqp/Ship- 738/3758', 'Gate- E73', 'HO3 >', 'Dep- 1200 24DEC', 'Layover 24:30', 'AT 45 2ND ST', 'AA 12 : 24DEC-25DEC', 'M/U- 00:08', 'Blk- 2:33/Turn- 1:42']) {
    assert.strictEqual(trip(m).saved().legs.length, 2, m);
  }
  assert.strictEqual(pasted('DL9001 ATL-MC0\nDL9003 LGA-ATL\nRpt- 0800 24DEC\n' + ONE + LAST).saved().legs.length, 2, 'a list above the details');
});

test('corrected by the pilot: said no more, its times are placed; what isn\'t an airport code is marked', () => {
  const p = trip('DL9002 : MC0-LGA' + TIMES);
  fill(p, 'f117-leg-depApt-1', 'M0');
  assert.match(text(p.results()), /DL9002 M0–LGA: airport not read/);
  fill(p, 'f117-leg-depApt-1', ' mco ');
  assert.doesNotMatch(text(p.results()), /not read/);
  assert.deepStrictEqual([p.saved().legs[1].depApt, p.saved().legs[1].arrApt], ['MCO', 'LGA']);
  fill(p, 'f117-latt-leg', '1');
  assert.strictEqual(at(p.latt().PUSH_Z), '18:50');
  assert.match(text(p.lattCard()), /Latest Pushback, MCO–LGA .*18:50L MCO/);
  const again = openPage(p.saved(), NOW);
  assert.match(again.whole(), /id="f117-leg-depApt-1"[^>]*value="MCO"/);
  p.window._f117RemoveLeg(1);
  assert.match(text(p.results()), /Max FDP 14:00/);
});

test('the first airport misread: the report\'s time zone isn\'t certain, until it is corrected', () => {
  const p = pasted('Rpt- 0800 24DEC\n' + ONE.replace('ATL', 'A7L') + LAST);
  assert.match(text(p.results()), /Time zone of A7L unknown.*not certain/);
  assert.match(text(p.results()), /A7L–MCO: airport not read/);
  fill(p, 'f117-leg-depApt-0', 'ATL');
  assert.strictEqual(p.saved().depApt, 'ATL');
  assert.doesNotMatch(text(p.results()), /unknown|not certain|not read/);
});
