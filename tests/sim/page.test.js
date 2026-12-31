'use strict';

// The words of the simulated month (PB.simPage): why a trip is there, which lines were denied or brought nothing.
// The page's own code with a stand-in element; the month comes from a made-up engine result.

const test = require('node:test');
const assert = require('node:assert');
const { PB: { chance }, sim, between, trip, cat } = require('./sim_page.js');
const { load } = require('../mybid/mybid_page.js');

const text = (h) => h.replace(/<li>/g, '\n').replace(/<[^>]*>/g, '').trim();

// lines, trips: as PB.sim.run gives them. → the parts of the page as text
function show(month, more) {
  const o = Object.assign({ rank: 5, category: cat({ name: 'BAS-1-CA', known: true }), notes: [] }, more), on = {}, parts = {};
  const part = (id) => (parts[id] = parts[id] || { innerHTML: '', hidden: true, value: '60:00', appendChild() {}, scrollIntoView() {}, focus() {}, remove() {}, removeAttribute() {}, setAttribute() {} });
  const box = { innerHTML: '', isConnected: true, contains: () => true, querySelector: part, querySelectorAll: () => [] };
  Object.assign(part('#sim-th'), { value: '60:00' }); part('#sim-hi').value = '80:00'; part('#sim-had').value = '0:00';
  const window = { getPreAwardStyle: () => ({ label: 'Vacation', abbr: 'V' }), _appStateRef: { bidPeriodStart: '2027-01-01', bidPeriodEnd: '2027-01-31', preAwards: new Map(more && more.preAwards),
    occurrenceFilters: (more && more.filters) || [{ type: 'pairing-length', subtype: 'exact', mode: 'award', params: { value: 3 } }, { type: 'pairing-length', subtype: 'exact', mode: 'award', params: { value: 2 } }],
    pairings: [{ number: '7', tripDays: [{ nights: [0, 0], layoverCity: 'BOS' }, { nights: null }] }] } };
  const words = load();
  const PB = { bidWords: words.PB.bidWords, bid: words.PB.bid, escapeHtml: String, settings: { get: (k, d) => (more && more.set ? { 'BAS-1-CA': { rank: 5, period: '2027-01-01' } } : d), set() {} }, readTime: (t) => { const m = /(\d+):(\d\d)/.exec(t); return m[1] * 60 + +m[2]; },
    sim: Object.assign({}, sim, { category: () => o.category, setup: () => ({ crew: more && more.set, place: 0.3 }), dayChance: () => Array.from({ length: 31 }, (_, d) => (d === 4 ? 0.32 : 0.98)), run: (s, seed) => Object.assign({ full: true, credit: 4000, trips: [], lines: [], seed }, month), outcome: (s, all) => Object.assign({ lines: [], credit: 4680, weekend: { off: 5.2, of: 8 }, months: all.filter((m) => m.full) }, more && more.told) }),
    bidLineName: (f) => f.mode + ' ' + f.type,
    pairings: { simCategory: () => 'BAS-1-CA', simChance: () => (more && more.set ? { share: 0.6 } : null), simTaken: () => ({ days: 0, credit: 0 }), simInput: () => o, buildPairingCard: () => ({}) } };
  PB.simDraws = { count: () => 40, ready: () => true, start: (f) => f(40) };
  const slots = {}, document = { addEventListener: (t, fn) => { on[t] = fn; }, querySelectorAll: () => [1, 2, 3].map((n) => slots[n] = { innerHTML: '', getAttribute: () => String(n) }) };
  PB.chance = Object.assign({}, chance, { rough: () => '' });
  new Function('PB', 'window', 'document', 'setTimeout', 'clearTimeout', '// ' + between('// SIMULATE MY MONTH, THE PAGE (PB.simPage)', '// FILTER BUILDER — Avoid/Award mode filters'))(PB, window, document, () => {}, () => {});
  PB.simPage.mount(box);
  const card = box.innerHTML, tap = (name, value) => on.click({ target: { closest: () => ({ hasAttribute: (a) => a === name, getAttribute: () => value }) } });
  if (month.trips && month.trips.length) tap('data-trip', month.trips[0].trip.id);
  if (more && more.again) for (let i = 0; i < more.again; i++) tap('data-again');
  const result = part('#sim-result').innerHTML;
  const lines = [1, 2, 3].map((n) => slots[n] && text(slots[n].innerHTML));
  return { slots: lines, card: text(card), result, all: text(result), why: text(part('.sim-why').innerHTML), said: (text(result).split('What PBS did with your lines here')[1] || '').replace('An estimate, not a prediction.', '').trim().split('\n') };
}
const got = (line, more) => ({ trip: Object.assign(trip('7|2027-01-05', Date.UTC(2027, 0, 5) / 864e5, 2, 12), { number: '7', date: '2027-01-05' }, more), line });

test('one line that says why the trip is there', () => {
  const award = [{ n: 1, kind: 'award', state: 'awarded' }];
  assert.match(show({ trips: [got(1)], lines: award }).why, /^From line 1: 3-day trips/);
  assert.match(show({ trips: [got('star')], lines: award }).why, /^From your star\./);
  assert.match(show({ trips: [got('pbs')], lines: award }).why, /^PBS filled this in\. Your Award lines had no more trips/);
  assert.match(show({ trips: [got('pbs')], lines: [] }).why, /^PBS filled this in\. No Award line/);
  assert.match(show({ trips: [got(1)], lines: award }).why, /Starts Jan 5$/);
});

test('which lines were denied and which brought nothing', () => {
  const lines = [{ n: 1, kind: 'off', state: 'partly', kept: ['2027-01-04'], denied: ['2027-01-06', '2027-01-05', '2027-02-02'] }, { n: 2, kind: 'avoid', state: 'honored' }, { n: 2, kind: 'avoid', state: 'denied' },
    { n: 'credit', kind: 'set', state: 'denied' }, { n: 'star', kind: 'award', state: 'gone' }, { n: 3, kind: 'award', state: 'no fit' }, { n: 'stop', kind: 'avoid', state: 'denied' }, { n: 4, kind: 'award', state: 'not reached' }, { n: 5, kind: 'award', state: 'not reached' }];
  assert.deepStrictEqual(show({ lines }).said, ['Line 1 partly denied: no full line with Jan 5, Jan 6 and Feb 2 off.', 'Line 2 was partly denied: no full line without breaking it.', 'The credit window you asked for was denied: no full line without breaking it.',
    'Your ★ trips brought nothing: no such trip was left.', 'Line 3 brought nothing: the trips left didn’t fit.', 'Lines 4 and 5 weren’t needed: the month was full.']);
  // Feb 2 is after the period: said when the pilot named the date, not for a weekday
  const dow = show({ lines: lines.slice(0, 1) }, { filters: [{ type: 'prefer-off', subtype: 'dow', mode: 'avoid', params: { dows: [2] } }] });
  assert.deepStrictEqual(dow.said, ['Line 1 partly denied: no full line with Jan 5 and Jan 6 off.']);
  assert.deepStrictEqual(show({ lines: [{ n: 1, kind: 'award', state: 'awarded' }] }).said, ['All honored.']);
  assert.deepStrictEqual(show({ lines: [{ n: 9, kind: 'set', state: 'skipped', name: 'Pattern' }] }, { notes: [6] }).said, ['Not simulated: Pattern.', 'Line 6 not simulated: PBS has no words for it.']);
});

test('a forced trip says so, and a day off lost to it has the same reason', () => {
  const x = Object.assign(got('forced'), { day: Date.UTC(2027, 0, 6) / 864e5 }), lines = [{ n: 1, kind: 'off', state: 'partly', kept: ['2027-01-04'], denied: ['2027-01-06', '2027-01-09'], forced: ['2027-01-06'] }];
  const p = show({ trips: [x], lines });
  assert.match(p.why, /^PBS forced this trip: too few pilots left for Jan 6\./);
  assert.deepStrictEqual(p.said, ['Line 1 partly denied: Jan 6 isn’t off. PBS forced this trip: too few pilots left for Jan 6.', 'Line 1 partly denied: no full line with Jan 9 off.']);
});

test('about as likely reserve, no full line', () => {
  const says = (rank) => show({}, { rank }).all;
  assert.doesNotMatch(says(20), /reserve/);
  assert.match(says(21), /At this seniority reserve is about as likely\. If you do get a regular line, it could be this\./);
  assert.match(show({ full: false }).all, /No full line is possible/);
  assert.match(show({ full: false, reserve: true }).all, /Reserve Bid Group/);
});

test('days off, days taken, credit; "an estimate" is always there', () => {
  const p = show({ trips: [got(1)], credit: 4687 }, { preAwards: [['2027-01-10', 'VACATION'], ['2027-01-11', 'VACATION']] });
  assert.match(p.all, /78:07 credit/);
  assert.match(p.all, /This one: 1 trip · 27 days off · 2 days taken · 78:07 credit\. Tap a trip\./);
  assert.match(p.all, /An estimate, not a prediction\./);
  assert.match(show({}, { category: cat({ name: 'SEA-330-CA', known: false }) }).card, /No numbers for SEA 330 CA yet/);
});

test('the legal line: the tightest rest, and never "Legal" when something isn\'t known', () => {
  const duties = (n) => [{ a: 0, b: 600, fdp: 540, blk: 300 }].slice(0, n), at = (d, more) => { const day = Date.UTC(2027, 0, d) / 864e5; return { line: 1, trip: Object.assign(trip('7|' + d, day, 1, 5), { number: '7', date: '2027-01-0' + d, duties: duties(1) }, more) }; };
  assert.match(show({ trips: [at(1), at(2), at(3)] }).all, /Legal: before every report at least 120 hours in a row free within 168; the tightest is Jan 3\. Trips from last month are not counted\./);
  assert.match(show({ trips: [at(1)] }).all, /Legal: before every report a full week free\./);
  const blind = show({ trips: [at(1), at(3, { duties: null })] }).all;
  assert.match(blind, /Not checked: the duty times of #7 aren’t known\./); assert.doesNotMatch(blind, /Legal/);
  const other = show({ trips: [at(9)] }, { taken: [{ start: Date.UTC(2027, 0, 5) / 6e4, end: Date.UTC(2027, 0, 6) / 6e4, duty: true }] }).all;
  assert.match(other, /Rest: before every report .* The hours of your training and other days aren’t known\./); assert.doesNotMatch(other, /Legal/);
});

test('what usually happens, and the line that is hardest to get', () => {
  const lines = [{ n: 1, kind: 'award', shown: 0.4 }, { n: 2, kind: 'award', shown: 0.2 }, { n: 'star', kind: 'award', shown: null }];
  assert.match(show({}, { told: { lines } }).all, /Usually 5 of 8 weekend days off and about 78 hours\. Hard to get: award pairing-length\./);
  assert.doesNotMatch(show({}, { told: { lines: [{ n: 1, kind: 'award', shown: 0.5 }] } }).all, /Hard to get/);
});

test('no button to run it; Another shows the next month, and after the last the typical one again', () => {
  const month = { trips: [got(1)], lines: [] };
  assert.doesNotMatch(show(month).card + show(month).result, /Simulate|Run again/);
  assert.match(show(month).all, /^A typical month/);
  assert.match(show(month, { again: 1 }).all, /^Another month you could get/);
  assert.match(show(month, { again: 40 }).all, /^A typical month/);
});

test('dots on lines and days: words with each colour; none without a seniority', () => {
  const told = { lines: [{ n: 1, kind: 'off', of: 8, shown: 0.62 }, { n: 2, kind: 'award', shown: 0.71 }, { n: 3, kind: 'award', shown: null }] }, month = { trips: [got(1)] };
  const p = show(month, { set: true, told });
  assert.deepStrictEqual(p.slots, ['usually 5 of 8 days off', 'you get one in about 7 of 10 months', 'usually not needed: your month is full before this line']);
  assert.match(p.result, /aria-label="Jan 5, when you ask for it: off in about 3 of 10 months"/);
  assert.match(p.why, /Sometimes still there at your turn\.$/);
  const none = show(month, { told });
  assert.deepStrictEqual(none.slots, ['', '', '']);
  assert.doesNotMatch(none.result, /sim-date/);
  assert.match(none.card, /Move the slider to your place/);
});
