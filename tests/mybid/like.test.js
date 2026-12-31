'use strict';

// More like this / Less like this: a trip's facts as conditions, where the new line goes; Duty On, the condition it brings.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip, jan, F, between, html } = require('./mybid_page.js');
const vm = require('node:vm');

const three = { type: 'pairing-length', subtype: 'exact', params: { value: 3 } };
const city = (...c) => ({ type: 'layovers-in', subtype: 'prefer', params: { cities: c, match: 'any' } });

function facts(p, like) {
  const c = load();
  Object.assign(c, {
    faceTime: (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), faceHM: (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'),
    faceDate: (k) => k, getUSHoliday: (y, m, d) => (m === 0 && d === 1 ? "New Year's" : m === 0 && d === 18 ? 'MLK Day' : m === 1 && d === 1 ? 'Test Day' : null), holidayPays: (n) => n === "New Year's",
  });
  vm.runInContext(between('function awayOn(', '// "What do you like about it?"') + '\nthis.tripFacts = tripFacts; this.factConditions = factConditions;', c);
  return { list: plain(c.tripFacts(p, like)), conds: (x) => plain(c.factConditions(x)), say: (x) => c.PB.bidWords.condition(x) };
}
// Mon 4 and Fri 8 January: only the second works a weekend
const T = trip('1', 3, [4, 8], ['BOS', 'MIA'], { layovers: [{ city: 'BOS', durationMins: 1590, dayIdx: 0 }, { city: 'MIA', durationMins: 650, dayIdx: 1 }], ci: 390, co: 1290, legs: 4, containsRedeye: true });

test('what bothers: the trip\'s own facts, each as a condition', () => {
  const f = facts(T, false);
  assert.deepStrictEqual(f.list.map((x) => x.say + ' = ' + f.say(x.c)), [
    'The overnight in Boston = layover in Boston', 'The overnight in Miami = layover in Miami',
    'The long layover in Boston (26:30) = layover longer than 24:00', 'The short layover in Miami (10:50) = layover shorter than 11:00',
    '3 days long = 3-day trips', 'The early report (06:30) = check-in before 07:00', 'The late release (21:30) = check-out after 20:00',
    'It works a weekend = duty on a Saturday or Sunday', 'A day with 4 legs = a day with more than 3 legs', 'The red-eye = a red-eye',
    'Too little credit per day (5:00) = credit per day 5:00 or less']);
});

test('every fact fits the trip it comes from, and PBS has a line for it', () => {
  for (const p of [T, trip('2', 1, [1], [], { ci: 1020, co: 75 }), trip('3', 2, [5], ['SAN'], { ci: 660, co: 900 })]) for (const like of [true, false]) for (const x of facts(p, like).list) {
    const c = load();
    assert.ok(c.bidCount([[x.c]], [p]).all.trips, x.say);
    const line = c.PB.bid.linesFromFilter({ ...x.c, mode: like ? 'award' : 'avoid' }).lines.map(c.PB.bid.lineText);
    assert.strictEqual(line.length, 1, x.say);
    assert.strictEqual(c.PB.bid.lineText(c.PB.bid.parseLine(line[0])), line[0]);
    assert.notStrictEqual(c.PB.bid.parseLine(line[0]).kind, 'raw', line[0]);
  }
});

test('a holiday worked, and holidays free, by the trip\'s own dates', () => {
  const say = (p, like) => facts(p, like).list.map((x) => x.say).filter((t) => /New Year/.test(t));
  assert.deepStrictEqual(say(trip('2', 1, [1]), false), ["It works New Year's (2027-01-01, holiday pay)"]);
  assert.deepStrictEqual([say(T, false), say(T, true)], [[], ["No duty on New Year's (holiday pay), MLK Day and Test Day"]]);
});

test('only laying over on a holiday: the day off itself; with duty that day it stays Duty On', () => {
  const p = trip('5', 4, [16], ['BOS', 'BOS', 'BOS']);
  p.tripDays.forEach((d, i) => { if (i === 2) d.on = null; });                    // 16 Jan + 2 = MLK Day
  const say = (t) => facts(t, false).list.filter((x) => /MLK/.test(x.say));
  assert.deepStrictEqual(say(p), [{ say: 'Away on MLK Day (2027-01-18)', c: { type: 'prefer-off', subtype: 'dates', params: { dates: ['2027-01-18'] } } }]);
  assert.deepStrictEqual(say(trip('6', 3, [16], ['BOS', 'BOS'])).map((x) => x.say), ['It works MLK Day (2027-01-18)']);
  assert.ok(!facts(p, true).list.some((x) => /Away/.test(x.say)));
});

test('away on a holiday after the bid period: PBS takes the date, and the line keeps it', () => {
  const p = trip('7', 4, [30], ['BOS', 'BOS', 'BOS']);
  p.tripDays.forEach((d, i) => { if (i === 2) d.on = null; });                    // 30 Jan + 2 = 1 February
  const x = facts(p, false).list.filter((y) => /Test Day/.test(y.say));
  assert.deepStrictEqual(x.map((y) => y.say), ['Away on Test Day (2027-02-01)']);
  const bid = load().PB.bid, line = bid.lineText(bid.linesFromFilter({ ...x[0].c, mode: 'avoid' }).lines[0]);
  assert.strictEqual(line, 'Prefer Off Feb 1, 2027');
  assert.deepStrictEqual(plain(bid.parseLine(line)).dates, ['2027-02-01']);
});

test('city and length of the same layover become one Layover On; of another layover they stay two', () => {
  const f = facts(T, true), pick = (re) => f.list.filter((x) => re.test(x.say));
  assert.deepStrictEqual(f.conds(pick(/overnight in Boston|long layover/)), [{ type: 'layover-on', params: { cities: ['BOS'], length: { op: 'gt', mins: 1440 } } }]);
  assert.strictEqual(f.conds(pick(/overnight in Miami|long layover/)).length, 2);
});

test('a new Avoid goes above the Award lines, a new Award above the broader ones', () => {
  const trips = [trip('1', 3, [4, 11], ['BOS', 'MIA']), trip('2', 3, [5], ['MIA', 'MIA']), trip('3', 2, [6], ['BOS'])];
  const list = [F('avoid', 'prefer-off', 'dow', { dows: [0] }), { ...city('SAN'), mode: 'award' }, { ...three, mode: 'award' }];
  const at = (f, l) => load().bidPlace(l || list, f, trips);
  assert.strictEqual(at({ ...city('BOS'), mode: 'avoid' }), 1);
  assert.strictEqual(at({ ...city('BOS'), mode: 'award', and: [three] }), 2);
  assert.strictEqual(at({ ...city('BOS'), mode: 'award' }), 3, 'no line above asks for all of its trips');
  assert.strictEqual(at({ ...city('BOS'), mode: 'avoid' }, list.slice(0, 1)), 1);
});

// ── Duty On ──
test('Duty On goes by departure; a day of layover is no duty', () => {
  const p = trip('1', 3, [4, 8], ['BOS']);
  p.tripDays = [{ legs: [{}], on: [0, 0] }, { legs: [{}], on: [2, 2] }];      // off all of the second day
  const days = (params, mode) => { const f = F(mode || 'avoid', 'duty-on', null, params), c = load([f]); return [...c.lineDepartures(p, f, p.starts)]; };
  assert.deepStrictEqual(days({ dows: [6] }), []);                            // Friday 8: the Saturday is the layover
  assert.deepStrictEqual(days({ dows: [0] }), jan(8));
  assert.deepStrictEqual(days({ dows: [6, 0], not: true }, 'award'), jan(4));
  assert.deepStrictEqual(days({ dates: ['2027-01-04'] }), jan(4));
  assert.deepStrictEqual([days({ dates: [] }), days({ dates: [], not: true })], [[], []], 'nothing asked: nothing caught');
});

test('Duty On as PBS writes it, and through a saved bid', () => {
  const bid = load().PB.bid, line = (f) => bid.lineText(bid.linesFromFilter(f).lines[0]);
  const no = F('award', 'duty-on', null, { dows: [6, 0], not: true }), xmas = F('avoid', 'duty-on', null, { dates: ['2026-12-25', '2027-01-01'] });
  assert.strictEqual(line(no), 'Award Pairings If Not Any Duty On Saturday, Sunday');
  assert.strictEqual(line(xmas), 'Avoid Pairings If Any Duty On Dec 25, 2026, Jan 1, 2027');
  assert.deepStrictEqual(plain(bid.readSaved(JSON.stringify(bid.savedForm([no, xmas], null))).filters), [no, xmas]);
});

test('the days a duty is on, in base time', () => {
  const box = { faceClock: (t) => +t.slice(0, 2) * 60 + +t.slice(2), pairingCheckInMins: () => 360, zoneOffset: (c) => ({ BAS: -300, WST: -480 }[c] ?? null), dateToKey: (d) => d.toISOString(), occurrenceDate: (k, n) => new Date(Date.UTC(2027, 0, 4 + n)),
    landsAt: (d) => d.lands };
  vm.createContext(box); vm.runInContext(between('function dutyDays(', '// Does the trip, for a departure on startKey, have duty'), box);
  const on = (offset, dep, from, to, lands, i = 1) => plain(box.dutyDays({}, { offset, legs: [{ depCity: from, depTime: dep, arrCity: to }], lands }, i, 'BAS', '2027-01-04'));
  assert.deepStrictEqual(on(0, '0700', 'BAS', 'WST', 600, 0), [0, 0]);
  assert.deepStrictEqual(on(1, '1900', 'BAS', 'WST', 1440 + 1290), [1, 2], '21:30 there is 00:30 at base');
  assert.deepStrictEqual(on(1, '2130', 'WST', 'BAS', 2880 + 330), [1, 2], 'report 20:30 there, 23:30 at base');
  assert.deepStrictEqual(on(1, '2230', 'WST', 'BAS', 2880 + 390), [2, 2], 'report 21:30 there is the next day at base');
  assert.deepStrictEqual(on(1, '1900', 'BAS', 'XXX', 1440 + 1410), [1, 1], 'release at 00:00 sharp is the day before; an unknown zone counts as base');
});

test('the buttons are on the card, in the trip window, and stay out of Compare', () => {
  assert.match(html, /addNote\(card, p\);\n  card\.appendChild\(likeButtons\(p\)\);/);
  assert.match(html, /el\.insertBefore\(likeButtons\(p\), el\.firstChild\)/);
  assert.match(html, /\.cmp-cards \.card-like \{ display:none; \}/);
});
