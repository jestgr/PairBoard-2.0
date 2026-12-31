'use strict';

// My Bid: a line in plain words, and what each line catches when PBS reads from the top.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip, F } = require('./mybid_page.js');

const three = { type: 'pairing-length', subtype: 'exact', params: { value: 3 } };
const city = (...c) => ({ type: 'layovers-in', subtype: 'prefer', params: { cities: c, match: 'any' } });

test('a line in plain words, the trip\'s length first', () => {
  const say = (f) => load().PB.bidWords.text(f);
  assert.strictEqual(say({ ...city('BOS', 'SAN'), mode: 'award', and: [three] }), 'Award 3-day trips and layover in Boston or San Diego');
  assert.strictEqual(say(F('avoid', 'pairing', 'checkin-time', { op: 'before', mins: 420 })), 'Avoid check-in before 07:00');
  assert.strictEqual(say(F('avoid', 'prefer-off', 'dates', { dates: ['2027-01-24', 'JAN25'] })), 'Prefer Off Jan 24, Jan 25');
  assert.strictEqual(say(F('avoid', 'commutable', null, { checkInAfter: 600, checkOutBefore: 1200, checkOutEarliest: 120 })), 'Avoid trips you can’t commute to: check-in before 10:00, or check-out after 20:00 or before 02:00');
  assert.strictEqual(say(F('award', 'layover-on', null, { cities: ['BOS'], length: { op: 'gt', mins: 1440 }, dows: [5, 6] })), 'Award layover in Boston longer than 24:00 on a Friday or Saturday night');
});

test('which part belongs to which condition, also when the length is shown first', () => {
  const w = load().PB.bidWords.line({ ...city('BOS'), mode: 'award', and: [three] });
  assert.deepStrictEqual(plain(w.parts), [{ i: 1, text: '3-day trips' }, { i: 0, text: 'layover in Boston' }]);
});

const TRIPS = [trip('1', 3, [4, 11], ['BOS', 'MIA']), trip('2', 3, [5], ['MIA', 'MIA']), trip('3', 2, [6, 7, 8], ['BOS'])];
const got = (filters) => plain(load(filters).bidNumbers(filters, TRIPS)).map((r) => [r.got.trips, r.got.days]);

test('top-down: a departure counts at the first line that catches it', () => {
  assert.deepStrictEqual(got([F('avoid', 'prefer-off', 'dates', { dates: ['2027-01-05'] }), { ...city('BOS'), mode: 'award' }, { ...three, mode: 'award' }]), [[2, 2], [2, 4], [0, 0]]);
  assert.deepStrictEqual(got([{ ...three, mode: 'award' }, { ...city('BOS'), mode: 'award' }]), [[2, 3], [1, 3]]);
});

test('an Avoid below an Award takes only what the Award left', () => {
  assert.deepStrictEqual(got([{ ...three, mode: 'award' }, { ...city('BOS'), mode: 'avoid' }]), [[2, 3], [1, 3]]);
});

test('Commutable keeps the trips you can commute to: the line catches the others', () => {
  const late = trip('4', 1, [9], [], { ci: 900 });
  const f = [F('avoid', 'commutable', null, { checkInAfter: 600 })];
  assert.deepStrictEqual(plain(load(f).bidNumbers(f, TRIPS.concat(late)))[0].got, { trips: 3, days: 6 });
});
