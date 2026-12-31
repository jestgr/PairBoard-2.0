'use strict';

// My Bid: several conditions on one line, and what is said when the lines above leave nothing.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip, F } = require('./mybid_page.js');

const three = { type: 'pairing-length', subtype: 'exact', params: { value: 3 } };
const city = (...c) => ({ type: 'layovers-in', subtype: 'prefer', params: { cities: c, match: 'any' } });
const aw = (c, ...and) => ({ ...c, mode: 'award', ...(and.length ? { and } : {}) }), av = (c) => ({ ...c, mode: 'avoid' });
const TRIPS = [trip('1', 3, [4, 11], ['BOS', 'MIA']), trip('2', 3, [5], ['MIA', 'MIA']), trip('3', 2, [6, 7, 8], ['BOS'])];
const advice = (filters) => { const c = load(filters), rows = c.bidNumbers(filters, TRIPS); return plain(filters.map((f, i) => c.bidAdvice(rows, filters, i))); };

test('a broad Award above a narrower one: swap them', () => {
  assert.deepStrictEqual(advice([aw(three), aw(city('BOS'), three)]), [null, { why: 'broad', lines: [0], to: 0 }]);
  assert.deepStrictEqual(advice([aw(city('BOS'), three), aw(three)]), [null, null], 'after the swap both catch trips');
});

test('the broad line is named with others in between', () => {
  assert.deepStrictEqual(advice([aw(three), aw(city('BOS')), aw(city('BOS'), three)])[2], { why: 'broad', lines: [0], to: 0 });
});

test('the same trips asked for twice: no swap, it would not help', () => {
  assert.deepStrictEqual(advice([aw(three), aw({ ...three, subtype: 'gt', params: { value: 2 } })])[1], { why: 'same', lines: [0] });
});

test('an Avoid above took them; no trip fits at all; two lines share them', () => {
  assert.deepStrictEqual(advice([av(city('MIA')), aw(three)])[1], { why: 'above', lines: [0] });
  assert.deepStrictEqual(advice([aw(city('SAN'))])[0], { why: 'none', lines: [] });
  assert.deepStrictEqual(advice([av(city('MIA')), aw(city('BOS')), aw(F('award', 'pairing-length', 'lt', { value: 9 }))])[2], { why: 'above', lines: [0, 1] });
});

test('an Avoid that comes too late, below the Award with its trips', () => {
  assert.deepStrictEqual(advice([aw(three), av(city('MIA'))])[1], { why: 'late', lines: [0], to: 0 });
});

test('all in one trip or any of them, by departure', () => {
  const c = load(), n = (...lines) => plain(c.bidCount(lines, TRIPS));
  assert.deepStrictEqual(n([three], [city('BOS')]), { all: { trips: 1, days: 2 }, any: { trips: 3, days: 6 } });
  assert.deepStrictEqual(n([city('BOS')], [city('MIA')]).all, { trips: 1, days: 2 });
  const monday = { type: 'pairing-dow', params: { dows: [1] } }, sat = { type: 'layover-on', params: { cities: ['BOS'], dows: [5] } };
  assert.deepStrictEqual(n([monday], [three]), { all: { trips: 1, days: 2 }, any: { trips: 2, days: 3 } });
  assert.deepStrictEqual(n([sat], [monday]).all, { trips: 0, days: 0 });
});

test('two different cities can only be two layovers: no warning', () => {
  const warn = (f) => load().PB.bid.cautions(f).length;
  assert.strictEqual(warn(aw(city('BOS'), city('MIA'))), 0);
  assert.strictEqual(warn(aw(city('BOS'), city('BOS', 'MIA'))), 1);
  assert.strictEqual(warn(aw(city('BOS'), { type: 'layover', subtype: 'duration', params: { op: 'gt', val: 24 } })), 1);
});
