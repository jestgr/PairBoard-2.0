'use strict';

// Standing and Current bid (PB.bidLists), saving them, and what an update or a new bid period does to a pilot's filters.

const test = require('node:test');
const assert = require('node:assert');
const { html, between, load, plain, F } = require('./mybid_page.js');

const { PB } = load(), L = PB.bidLists;
const off = (...dows) => F('avoid', 'prefer-off', 'dow', { dows }), days = (n, mode) => F(mode || 'award', 'pairing-length', 'exact', { value: n }), dates = (...d) => F('avoid', 'prefer-off', 'dates', { dates: d });
const withIds = (...list) => list.map((f, i) => Object.assign({ id: i + 1 }, f));
const names = (list) => list.map((f) => (f.params.value ? f.params.value + 'd' : f.type) + '#' + f.id).join(' ');

test('a line keeps its identity: ids are given once, a line that says the same is the same', () => {
  const cur = [days(3), days(2)], std = [Object.assign({ id: 7 }, days(2))];
  L.ids(cur, std);
  assert.strictEqual(names(cur), '3d#8 2d#7');
  const twice = [Object.assign({ id: 3 }, days(1)), Object.assign({ id: 3 }, days(2))];
  L.ids(twice, []);
  assert.strictEqual(new Set(twice.map((f) => f.id)).size, 2);
  assert.ok(L.same({ id: 1, type: 'a', mode: 'x', params: { b: 1, c: 2 } }, { params: { c: 2, b: 1 }, mode: 'x', type: 'a' }));
  assert.strictEqual(L.state(Object.assign({ id: 7 }, days(4)), std), 'changed');
});

test('copy one: in place of its twin, else after the line above it', () => {
  const cur = withIds(days(1), days(2), days(3)), std = [L.copy(cur[0]), Object.assign({ id: 9 }, days(5))];
  L.put(cur[2], cur, std);
  assert.strictEqual(names(std), '1d#1 3d#3 5d#9');
  cur[2].params.value = 4; L.put(cur[2], cur, std);
  assert.strictEqual(names(std), '1d#1 4d#3 5d#9');
  std[1].params.value = 6;
  assert.strictEqual(cur[2].params.value, 4, 'a copy, not the same object');
});

test('copy all: adds and updates in Current\'s order, never takes a line away, leaves dates and trip numbers out', () => {
  const cur = withIds(days(1), dates('2027-01-05'), days(2), F('award', 'pairing-number', null, { numbers: ['7'] }), days(3));
  const std = [Object.assign({ id: 5 }, days(9)), Object.assign({ id: 20 }, off(0)), Object.assign({ id: 1 }, days(1))];
  assert.strictEqual(names(L.putAll(cur, std)), '1d#1 2d#3 3d#5 prefer-off#20');
  const d = L.diff(cur, std);
  assert.deepStrictEqual([d.added.length, d.changed.length, d.out.length, d.moved], [1, 1, 1, true]);
  const after = L.diff(cur, L.putAll(cur, std));
  assert.deepStrictEqual([after.added.length, after.changed.length, after.out.length, after.moved], [0, 0, 1, false]);
});

test('what fits one month only: dates wherever they stand, and trip numbers; not weekdays', () => {
  assert.strictEqual(L.once(dates('2027-01-05')), 'date');
  assert.strictEqual(L.once(F('avoid', 'prefer-off', 'range', { start: '2027-01-05', end: '2027-01-08' })), 'date');
  assert.strictEqual(L.once(F('award', 'pairing-length', 'exact', { value: 3 }, [{ type: 'duty-on', params: { dates: ['2027-01-05'] } }])), 'date');
  assert.strictEqual(L.once(F('award', 'pairing-number', null, { numbers: ['7'] })), 'number');
  assert.strictEqual(L.once(off(0, 6)), null);
  assert.strictEqual(L.once(F('award', 'layover-on', null, { dows: [1], cities: ['BOS'] })), null);
});

test('a file with both bids reads back; an older file says nothing about Standing', () => {
  const cur = withIds(days(1)), std = withIds(off(0));
  const both = PB.bid.readSaved(JSON.stringify(PB.bid.savedForm(cur, null, std)));
  assert.deepStrictEqual([plain(both.filters), plain(both.standing)], [cur, std].map(plain));
  const old = PB.bid.readSaved(JSON.stringify({ app: 'pairboard-bid', version: 1, filters: [days(1)], options: {} }));
  assert.deepStrictEqual([plain(old.filters), old.standing], [[days(1)], null]);
  assert.strictEqual(PB.bid.readSaved([days(1)]).filters.length, 1);
  assert.strictEqual('standing' in PB.bid.savedForm(cur), false);
});

// followPeriod out of the page, with what it touches
function follow(was, standing, current) {
  const said = [], c = { appState: { pairings: [{}], standing, occurrenceFilters: current }, PB: { bidLists: L, pairings: { bidMoved: () => false }, myBid: { text: () => 'old', moved: (x) => said.push(x) } },
    bidPeriodRange: () => ({ start: new Date(2027, 0, 1), end: new Date(2027, 0, 30) }), BidPeriods: { of: (d) => d.getFullYear() * 12 + d.getMonth() }, setTimeout() {}, toast() {} };
  const run = new Function(...Object.keys(c), 'was', between('var _bidMoved = false;', 'function loadAllData() {') + '\nfollowPeriod(was); return { moved: _bidMoved, period: _bidFor };');
  return Object.assign(run(...Object.values(c), was), { current: c.appState.occurrenceFilters, said });
}
test('a new bid period: Current becomes a copy of Standing, the old one can come back; else it stays', () => {
  const jan = 2027 * 12, std = withIds(off(0)), cur = withIds(off(0), days(3));
  const r = follow(jan - 1, std, cur);
  assert.deepStrictEqual([r.moved, r.period, plain(r.current), r.said], [true, jan, plain(std), ['old']]);
  assert.notStrictEqual(r.current[0], std[0]);
  for (const [why, x] of [['the same period again', follow(jan, std, cur)], ['no Standing', follow(jan - 1, [], cur)], ['the first start after the update', follow(null, std, cur)], ['the first start after the update', follow(undefined, [], cur)]]) {
    assert.deepStrictEqual([x.moved, x.current], [false, cur], why);
  }
});

test('Standing is saved in a place of its own, and a bid that can\'t be read is not written over at the start', () => {
  const save = between('function saveBidFilters() {', '\n}\n');
  assert.match(save, /put\('bidFilters'/); assert.match(save, /put\('bidStanding'/);
  assert.match(html, /else _bidFiltersSaved = JSON\.stringify\(PB\.bid\.savedForm\(\[\], appState\.bidOptions\)\)/);
});

test('after "No": no article and no second no', () => {
  assert.deepStrictEqual(['a red-eye', 'no red-eye', 'check-in before 07:00', 'layover in Anchorage'].map(PB.bidWords.after), ['red-eye', 'trip with no red-eye', 'check-in before 07:00', 'layover in Anchorage']);
});
