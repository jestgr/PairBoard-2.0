'use strict';

// A layover's city, length and night as one PBS line, joined by "And": they all belong to the same layover. From a filter to
// the line, and back from the typed line without loss. All examples are made up.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const start = html.indexOf('// PBS BID DOCUMENT — bid lines as data'), end = html.indexOf('// FILTER BUILDER — Avoid/Award mode filters');
const box = { PB: { pairings: {} }, console };
vm.runInNewContext(html.slice(html.indexOf('(function() {', start), html.lastIndexOf('})();', end) + 5), box, { filename: 'index.html#bid' });
const bid = box.PB.bid;
const plain = (x) => JSON.parse(JSON.stringify(x));

const F = (params, mode, type) => ({ type: type || 'layover-on', mode: mode || 'award', params });
const line = (f) => { const r = bid.linesFromFilter(f); assert.strictEqual(r.lines.length, 1); return bid.lineText(r.lines[0]); };
const long = { op: 'gt', mins: 1800 }, night = ['2026-12-16'], range = { start: '2026-12-24', end: '2026-12-26' };

const CASES = [
  [F({ cities: ['bos'], length: long, dates: night }), 'Award Pairings If Any Layover In BOS And Of Duration > 030:00 And On Dec 16, 2026'],
  [F({ cities: ['BOS', 'DTW'], ...range }, 'avoid'), 'Avoid Pairings If Any Layover In BOS, DTW And On Date Between Dec 24, 2026 And Dec 26, 2026'],
  [F({ cities: ['BOS'], length: { op: 'range', from: 600, to: 1200 }, dates: ['2026-12-16', '2026-12-18'] }),
    'Award Pairings If Any Layover In BOS And Of Duration Between 010:00 And 020:00 And On Dec 16, 2026, Dec 18, 2026'],
  [F({ cities: ['BOS'], length: { op: 'lt', mins: 750 } }), 'Award Pairings If Any Layover In BOS And Of Duration < 012:30'],
  [F({ cities: ['BOS'], dows: [5, 6] }), 'Award Pairings If Any Layover In BOS And On Friday, Saturday'],
  [F({ dates: night }), 'Award Pairings If Any Layover On Dec 16, 2026'],
  [F({ ...range }), 'Award Pairings If Any Layover On Date Between Dec 24, 2026 And Dec 26, 2026'],
  [F({ dows: [3] }), 'Award Pairings If Any Layover On Wednesday'],
  [F({ length: long, dates: night }), 'Award Pairings If Any Layover Of Duration > 030:00 And On Dec 16, 2026'],
  [F({ length: long, ...range }), 'Award Pairings If Any Layover Of Duration > 030:00 And On Date Between Dec 24, 2026 And Dec 26, 2026'],
];

test('one layover, one line; read back it is the same data and the same text', () => {
  for (const [f, text] of CASES) {
    assert.strictEqual(line(f), text);
    const read = bid.parseLine(text);
    assert.deepStrictEqual(plain(read), plain(bid.linesFromFilter(f).lines[0]), text);
    assert.strictEqual(bid.lineText(read), text);
    assert.deepStrictEqual(plain(bid.render({ groups: [{ type: 'pairing', lines: [read] }] }).problems), [], text);
  }
});

test('with Else Start Next, Limit and another If on the line', () => {
  for (const text of ['Avoid Pairings If Any Layover In BOS And On Dec 16, 2026 Else Start Next Bid Group',
    'Award Pairings If Any Layover In BOS And Of Duration > 030:00 And On Date Between Dec 24, 2026 And Dec 26, 2026 If Pairing Length < 4 Days Limit 2']) {
    const read = bid.parseLine(text);
    assert.notStrictEqual(read.kind, 'raw', text);
    assert.strictEqual(bid.lineText(read), text);
  }
  assert.strictEqual(bid.parseLine('Avoid Pairings If Any Layover In BOS And Of Duration > 030:00 And On Dec 16, 2026').conditions[0].details.length, 2);
});

test('a line that can\'t be read is kept word for word', () => {
  for (const text of ['Avoid Pairings If Any Layover In BOS And On Dec 26, 2026 and Dec 24, 2026', 'Avoid Pairings If Any Layover In BOS And On Date Between Dec 26, 2026 And Dec 24, 2026',
    'Avoid Pairings If Any Layover In BOS And Starting At < 21:00', 'Avoid Pairings If Any Layover On Dec 16, 2026 And Starting At < 21:00', 'Avoid Pairings If Any Duty On Time < 06:00',
    'Award Pairings If Pairing Number 1234 Departing On Dec 16, 2026', 'Award Pairings If Pairing Number (Ordered) 1234, 1235', 'Avoid Pairings If Deadhead Day', 'Award Pairings If Time Off Before 3 Days',
    'Prefer Off Weekends',
    'Avoid Pairings If Pairing Length > 3 Days And On Dec 16, 2026', 'Avoid Pairings If Any Layover In BOS And On Someday']) {
    assert.deepStrictEqual(plain(bid.parseLine(text)), { kind: 'raw', text });
  }
});

test('filters saved before v2.0.36: weekdays as before, a range is a line now', () => {
  assert.strictEqual(line(F({ dows: [1, 2] }, 'avoid', 'layover-dow')), 'Avoid Pairings If Any Layover On Monday, Tuesday');
  assert.strictEqual(line(F(range, 'avoid', 'layover-range')), 'Avoid Pairings If Any Layover On Date Between Dec 24, 2026 And Dec 26, 2026');
  assert.strictEqual(line(F({ start: '2026-12-24', end: '2026-12-24' }, 'avoid', 'layover-range')), 'Avoid Pairings If Any Layover On Dec 24, 2026');
  assert.doesNotMatch(html.slice(html.indexOf("case 'layover-on': case"), html.indexOf("case 'carry-out':     return")), /no such line/);
  // a range without its dates is an error in the report, not a wrong line
  assert.ok(bid.render(bid.fromFilters([F({}, 'avoid', 'layover-range')], {}).bid).problems.some((p) => p.level === 'error'));
});

test('no line is called unconfirmed: a night without a city and weekdays are PBS lines', () => {
  for (const [f] of CASES) assert.deepStrictEqual(plain(bid.cautions(f)), []);
  assert.doesNotMatch(html, /Not confirmed: the PBS|PBS has no such line/);
  for (const text of ['Avoid Pairings If Not Any Layover On Saturday', 'Award Pairings If Every Layover In BOS', 'Award Pairings If Not Any Layover In BOS']) assert.strictEqual(bid.lineText(bid.parseLine(text)), text);
});

test('the words PBS uses read in and print back', () => {
  for (const c of ['Any Leg Is Redeye', 'Not Any Leg Is Redeye (Counting Deadhead Legs)', 'Pairing Total Credit > 020:00', 'Any Landing In BOS', 'Not Any Landing In (Counting Deadhead Legs) BOS, DTW',
    'Any Duty On Dec 24, 2026', 'Not Any Duty On Saturday, Sunday', 'Every Duty Legs < 3 legs', 'Any Duty Legs (Counting Deadhead Legs) > 2 legs', 'Total Legs In Pairing (Counting Deadhead Legs) < 5 legs',
    'Deadhead Legs = 0 legs', 'Deadhead Legs (PairingStage Beginning) > 0 legs', 'Any Sit Length > 003:00', 'TAFB < 050:00', 'Carry Out > 0 days', 'Pairing Carry-Out Credit > 000:00']) {
    const read = bid.parseLine('Avoid Pairings If ' + c);
    assert.strictEqual(read.kind, 'avoid', c);
    assert.strictEqual(bid.lineText(read), 'Avoid Pairings If ' + c);
  }
});

test('a line in PairBoard\'s older words reads in and prints in PBS\'s', () => {
  const OLD = { 'Pairing Credit > 000:01': 'Pairing Total Credit > 000:01', 'Redeye': 'Any Leg Is Redeye (Counting Deadhead Legs)', 'Not Redeye': 'Not Any Leg Is Redeye (Counting Deadhead Legs)',
    'Layover In BOS': 'Any Layover In BOS', 'Every Layover In BOS': 'Every Layover In BOS', 'Any Layover Duration > 030:00': 'Any Layover Of Duration > 030:00', 'Layover On Monday, Tuesday': 'Any Layover On Monday, Tuesday',
    'Landings In BOS Counting Deadhead Legs': 'Any Landing In (Counting Deadhead Legs) BOS', 'Deadhead Legs': 'Deadhead Legs > 0 legs', 'Not Deadhead Legs': 'Deadhead Legs = 0 legs',
    'Every Duty Legs < 3 Legs': 'Every Duty Legs (Counting Deadhead Legs) < 3 legs', 'Total Legs In Pairing Between 2 And 4 Legs': 'Total Legs In Pairing (Counting Deadhead Legs) Between 2 And 4 legs', 'Duty On Monday': 'Any Duty On Monday' };
  for (const [was, now] of Object.entries(OLD)) assert.strictEqual(bid.lineText(bid.parseLine('Avoid Pairings If ' + was + ' If Pairing Length > 3 Days Else Start Next Bid Group')), 'Avoid Pairings If ' + now + ' If Pairing Length > 3 Days Else Start Next Bid Group', was);
  assert.deepStrictEqual(plain(bid.parseLine('Award Pairings If Redeye Limit 2')), { kind: 'award', conditions: [{ anyEvery: 'any', prop: 'redeye', countingDeadhead: true }], limit: 2 });
});

test('two layover Ifs on one line: said that they may be two layovers', () => {
  const two = (f) => bid.cautions(f).some((t) => /two different layovers/.test(t));
  const on = { type: 'layover-on', params: { cities: ['BOS'], dates: night } }, city = (match) => ({ type: 'layovers-in', mode: 'award', params: { cities: ['BOS'], match } });
  assert.deepStrictEqual([two({ ...city('any'), and: [{ type: 'layover-range', params: range }] }), two({ ...city('any'), and: [on] }),
    two({ ...city('any'), and: [{ type: 'layover', subtype: 'duration', params: { op: 'gt', val: 30 } }] })], [true, true, true]);
  assert.deepStrictEqual([two({ ...city('every'), and: [on] }), two(city('any')), two({ ...on, mode: 'award', and: [{ type: 'credit', subtype: 'min', params: { min: 5 } }] })], [false, false, false]);
});
