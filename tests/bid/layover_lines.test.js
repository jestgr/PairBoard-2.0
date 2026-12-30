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
  [F({ cities: ['BOS', 'DTW'], ...range }, 'avoid'), 'Avoid Pairings If Any Layover In BOS, DTW And On Between Dec 24, 2026 and Dec 26, 2026'],
  [F({ cities: ['BOS'], length: { op: 'range', from: 600, to: 1200 }, dates: ['2026-12-16', '2026-12-18'] }),
    'Award Pairings If Any Layover In BOS And Of Duration Between 010:00 And 020:00 And On Dec 16, 2026, Dec 18, 2026'],
  [F({ cities: ['BOS'], length: { op: 'lt', mins: 750 } }), 'Award Pairings If Any Layover In BOS And Of Duration < 012:30'],
  [F({ cities: ['BOS'], dows: [5, 6] }), 'Award Pairings If Any Layover In BOS And On Friday, Saturday'],
  [F({ dates: night }), 'Award Pairings If Layover On Dec 16, 2026'],
  [F({ ...range }), 'Award Pairings If Layover On Between Dec 24, 2026 and Dec 26, 2026'],
  [F({ dows: [3] }), 'Award Pairings If Layover On Wednesday'],
  [F({ length: long, dates: night }), 'Award Pairings If Any Layover Duration > 030:00 And On Dec 16, 2026'],
  [F({ length: long, ...range }), 'Award Pairings If Any Layover Duration > 030:00 And On Between Dec 24, 2026 and Dec 26, 2026'],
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
    'Award Pairings If Any Layover In BOS And Of Duration > 030:00 And On Between Dec 24, 2026 and Dec 26, 2026 If Pairing Length < 4 Days Limit 2']) {
    const read = bid.parseLine(text);
    assert.notStrictEqual(read.kind, 'raw', text);
    assert.strictEqual(bid.lineText(read), text);
  }
  assert.strictEqual(bid.parseLine('Avoid Pairings If Any Layover In BOS And Of Duration > 030:00 And On Dec 16, 2026').conditions[0].details.length, 2);
});

test('a line that can\'t be read is kept word for word', () => {
  for (const text of ['Avoid Pairings If Any Layover In BOS And On Dec 26, 2026 and Dec 24, 2026', 'Avoid Pairings If Any Layover In BOS And On Between Dec 26, 2026 and Dec 24, 2026',
    'Avoid Pairings If Pairing Length > 3 Days And On Dec 16, 2026', 'Avoid Pairings If Any Layover In BOS And On Someday']) {
    assert.deepStrictEqual(plain(bid.parseLine(text)), { kind: 'raw', text });
  }
});

test('filters saved before v2.0.36: weekdays as before, a range is a line now', () => {
  assert.strictEqual(line(F({ dows: [1, 2] }, 'avoid', 'layover-dow')), 'Avoid Pairings If Layover On Monday, Tuesday');
  assert.strictEqual(line(F(range, 'avoid', 'layover-range')), 'Avoid Pairings If Layover On Between Dec 24, 2026 and Dec 26, 2026');
  assert.strictEqual(line(F({ start: '2026-12-24', end: '2026-12-24' }, 'avoid', 'layover-range')), 'Avoid Pairings If Layover On Dec 24, 2026');
  assert.doesNotMatch(html.slice(html.indexOf("case 'layover-on': case"), html.indexOf("case 'carry-out':     return")), /no such line/);
  // a range without its dates is an error in the report, not a wrong line
  assert.ok(bid.render(bid.fromFilters([F({}, 'avoid', 'layover-range')], {}).bid).problems.some((p) => p.level === 'error'));
});

test('what the handbook doesn\'t show is said; a city with dates or a length is not', () => {
  const said = (f) => bid.cautions(f).map((t) => /with a city/.test(t) ? 'city' : /weekdays/.test(t) ? 'weekday' : 'two');
  assert.deepStrictEqual(CASES.map(([f]) => plain(said(f)).join()), ['', '', '', '', 'weekday', 'city', 'city', 'city,weekday', 'city', 'city']);
  assert.deepStrictEqual(plain(said(F(range, 'avoid', 'layover-range'))), ['city']);
  for (const [f] of CASES) assert.doesNotMatch(bid.cautions(f).join(), /no such line|has no/);
  assert.match(bid.fromFilters([CASES[5][0]], {}).notes.join(), /^Filter #1: Not confirmed/);
});

test('two layover Ifs on one line: said that they may be two layovers', () => {
  const two = (f) => bid.cautions(f).some((t) => /two different layovers/.test(t));
  const on = { type: 'layover-on', params: { cities: ['BOS'], dates: night } }, city = (match) => ({ type: 'layovers-in', mode: 'award', params: { cities: ['BOS'], match } });
  assert.deepStrictEqual([two({ ...city('any'), and: [{ type: 'layover-range', params: range }] }), two({ ...city('any'), and: [on] }),
    two({ ...city('any'), and: [{ type: 'layover', subtype: 'duration', params: { op: 'gt', val: 30 } }] })], [true, true, true]);
  assert.deepStrictEqual([two({ ...city('every'), and: [on] }), two(city('any')), two({ ...on, mode: 'award', and: [{ type: 'credit', subtype: 'min', params: { min: 5 } }] })], [false, false, false]);
});
