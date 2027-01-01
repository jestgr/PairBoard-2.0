'use strict';

// The month in My Bid (PB.simPage): its numbers, what it gave each line, "Another", a day, and what is said behind a tap.
// The page's own code with stand-in elements; the months come from a made-up engine.

const test = require('node:test');
const assert = require('node:assert');
const { PB: { chance }, sim, between, trip, cat } = require('./sim_page.js');
const { load } = require('../mybid/mybid_page.js');

const text = (h) => String(h).replace(/<(?:\/p|\/li|\/div|\/b|br)>/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const CODE = '// ' + between('// SIMULATE MY MONTH, THE PAGE (PB.simPage)', '// UNDO IN MY BID (PB.bidHistory)');
const LINE = (n) => ({ type: 'pairing-length', subtype: 'exact', mode: 'award', params: { value: n } });

// month: what every run gives, or a function of the seed. more: { rank, category, notes, set (a seniority is set), filters, said, lines, preAwards, taken, standing }
function page(month, more) {
  const m = more || {}, parts = {}, on = {}, asked = [];
  const part = (id) => (parts[id] = parts[id] || { innerHTML: '', hidden: true, appendChild() {}, scrollIntoView() {}, focus() {} });
  const box = { innerHTML: '', isConnected: true, querySelector: part, querySelectorAll: () => [] };
  const filters = m.filters || [LINE(3), LINE(2), LINE(1)];
  const window = { getPreAwardStyle: () => ({ label: 'Vacation', abbr: 'V' }), _appStateRef: { bidPeriodStart: '2027-01-01', bidPeriodEnd: '2027-01-31', preAwards: new Map(m.preAwards), pairings: [{ number: '7', tripDays: [{ nights: [0, 0], layoverCity: 'BOS' }, { nights: null }] }] } };
  const rows = filters.map((f, i) => { const r = {}; return { r, getAttribute: () => String(i + 1), querySelector: (c) => (r[c] = r[c] || { innerHTML: '' }) }; });
  const document = { addEventListener: (t, fn) => { on[t] = fn; }, getElementById: () => null, querySelectorAll: (q) => (q === '[data-line]' ? rows : []) };
  const o = { rank: m.rank || 5, category: m.category || cat({ known: true }), notes: m.notes || [], taken: m.taken || [] }, words = load(), crew = { first: Date.UTC(2027, 0, 1) / 864e5 };
  const PB = { bidWords: words.PB.bidWords, bid: words.PB.bid, escapeHtml: String, settings: { get: (k, d) => (m.set ? { 'BAS-1-CA': { rank: o.rank, period: '2027-01-01' } } : d), set() {} },
    myBid: { list: () => filters, standing: () => !!m.standing, askOff: (k) => asked.push(k) }, chance: Object.assign({}, chance, { rough: () => '' }),
    ui: { modal: (x) => { box.sheet = x; return { close() {} }; } },
    pairings: { simCategory: () => 'BAS-1-CA', simChance: () => null, simCrew: () => crew, simTaken: () => ({ days: 0, credit: 0 }), simInput: () => o, buildPairingCard: () => ({}) },
    simDraws: { count: () => 40, ready: () => true, start: (f) => f(40) } };
  PB.sim = Object.assign({}, sim, { category: () => o.category, setup: () => ({ place: 0.3 }), dayChance: () => Array.from({ length: 31 }, (_, d) => (d === 4 ? 0.32 : 0.98)),
    run: (s, seed) => Object.assign({ full: true, credit: 4687, trips: [], lines: [], seed }, typeof month === 'function' ? month(seed) : month),
    outcome: (s, all) => { const said = {}; all.forEach((x) => { said[x.seed] = m.said || {}; }); return { said, lines: m.lines || [], months: all.filter((x) => x.full) }; } });
  new Function('PB', 'window', 'document', 'setTimeout', 'clearTimeout', 'performance', CODE)(PB, window, document, () => {}, () => {}, { now: () => 0 });
  PB.simPage.mount(box);
  const api = {
    sim: PB.simPage, asked, rows: () => rows.map((x) => [x.r['.bid-got'], x.r['.sr-only']].map((y) => text(y ? y.innerHTML : ''))),
    tap: (act) => { on.click({ target: { closest: () => ({ getAttribute: () => act }) } }); return api; },
    html: () => part('#sim-result').innerHTML, all: () => text(part('#sim-result').innerHTML), trip: () => text(part('#sim-trip').innerHTML), sheet: () => box.sheet && box.sheet.title + ' ' + text(box.sheet.body), sheetHtml: () => box.sheet.body,
  };
  return api;
}
const at = (d, more, line) => ({ line: line == null ? 1 : line, trip: Object.assign(trip('7|' + d, Date.UTC(2027, 0, d) / 864e5, 2, 12), { number: '7', date: '2027-01-' + String(d).padStart(2, '0') }, more) });
const got = (line, more) => Object.assign(at(5, null, line), more);

test('why the trip is there: short, and explained on a tap', () => {
  const award = [{ n: 1, kind: 'award', state: 'awarded' }], why = (x, lines) => page({ trips: [x], lines }).tap('trip 7|5').trip();
  assert.match(why(got(1), award), /^Jan 5 · Line 1: 3-day trips/);
  assert.match(why(got('star'), award), /From your star/);
  assert.match(why(got('pbs'), award), /PBS filled this in ?Your Award lines had no more trips/);
  assert.match(why(got('pbs'), []), /No Award line of yours asks/);
  assert.match(why(got('forced', { day: Date.UTC(2027, 0, 6) / 864e5 }), award), /PBS forced this trip ?Too few pilots left for Jan 6\./);
});

test('what PBS did with a line is said with that line; what is about none of them behind ⓘ', () => {
  const lines = [{ n: 1, kind: 'off', state: 'partly', denied: ['2027-01-06', '2027-01-05', '2027-02-02'], forced: ['2027-01-05'] }, { n: 2, kind: 'avoid', state: 'honored' }, { n: 2, kind: 'avoid', state: 'denied' },
    { n: 'credit', kind: 'set', state: 'denied' }, { n: 'star', kind: 'award', state: 'gone' }, { n: 3, kind: 'award', state: 'no fit' }, { n: 'stop', kind: 'avoid', state: 'denied' }, { n: 4, kind: 'award', state: 'not reached' }, { n: 9, kind: 'set', state: 'skipped', name: 'Pattern' }];
  const p = page({ lines }, { notes: [5] }), says = (n) => p.sim.line(n).says;
  assert.deepStrictEqual(says(1), ['Partly denied, Jan 5 isn’t off: PBS forced a trip, too few pilots left.', 'Partly denied, no full line with Jan 6 and Feb 2 off.']);
  assert.deepStrictEqual(says(2), ['Partly denied, no full line without breaking it.']);
  assert.deepStrictEqual(says(3), ['Brought nothing, the trips left didn’t fit.']);
  assert.deepStrictEqual(says(4), ['Not needed, the month was full.']);
  assert.deepStrictEqual(says(5), ['Not simulated: PBS has no words for it.']);
  const how = p.tap('how').sheet();
  for (const t of ['The credit window you asked for: denied, no full line', 'Your ★ trips: brought nothing, no such trip was left.', 'Your ★ and ⊘ count here.', 'An estimate, not a prediction.']) assert.ok(how.includes(t), t + '\n' + how);
  // Feb 2 is after the period: said when the pilot named the date, not for a weekday
  const dow = page({ lines: lines.slice(0, 1) }, { filters: [{ type: 'prefer-off', subtype: 'dow', mode: 'avoid', params: { dows: [2] } }] });
  assert.deepStrictEqual(dow.sim.line(1).says[1], 'Partly denied, no full line with Jan 6 off.');
});

test('each line: ✓, ✕, 4/8, or – when it wasn\'t reached; in words for a screen reader', () => {
  const said = { 1: { kind: 'off', of: 8, got: 0.5 }, 2: { kind: 'avoid', got: 1 }, 3: { kind: 'award', got: 0 }, 4: { kind: 'award', got: 0, late: true }, 5: { kind: 'award', got: 1, late: true }, 6: { kind: 'off', of: 2, got: 1 } };
  const p = page({}, { said, set: true, filters: [1, 2, 3, 4, 5, 6].map(LINE), lines: [{ n: 1, kind: 'off', of: 8, shown: 0.5 }] });
  assert.deepStrictEqual(p.rows().map((r) => r[0]), ['4/8', '✓', '✕', '–', '✓', '✓']);
  assert.deepStrictEqual(p.rows()[0][1], 'uncertain, 4 of 8 in this month');
  assert.strictEqual(p.rows()[3][1], 'not needed in this month');
});

test('the three numbers; days taken are no days off', () => {
  const p = page({ trips: [at(1)] }, { preAwards: [['2027-01-09', 'VACATION'], ['2027-01-11', 'VACATION']] });      // Jan 2, 3, 9, 10 … are weekends
  assert.match(p.all(), /8 ?\/9 weekend days/);
  assert.match(p.all(), /27 days off/);
  assert.match(p.all(), /78:07 credit/);
  assert.match(p.tap('stat off').sheet(), /^Days off In 40 simulated months\. .* 2 days taken: your Pre-Awards/);
});

test('a number over all months: the counts add up, the one you see is marked; credit has its window', () => {
  const p = page((s) => ({ trips: s % 4 ? [at(1)] : [at(1), at(8)] })).tap('stat off');
  const n = [...p.sheetHtml().matchAll(/<span role="cell">(\d+)<\/span><i[^>]*><\/i><span role="cell">(\d+)<\/span>/g)].map((x) => [+x[1], +x[2]]);
  assert.deepStrictEqual(n, [[27, 10], [29, 30]]);
  assert.strictEqual(p.sheetHtml().match(/sim-here/g).length, 1);
  assert.match(p.tap('stat cr').sheetHtml(), /id="sim-th"/);
});

test('Another: the typical month, then all others once in a mixed order, the same each time', () => {
  const seen = (p) => { const out = []; for (let i = 0; i < 41; i++) { out.push(p.all().match(/(\d+:\d\d) credit/)[1]); p.tap('again'); } return out; };
  const month = (s) => ({ credit: 3600 + s }), a = seen(page(month)), b = seen(page(month));
  assert.deepStrictEqual(a, b);
  assert.strictEqual(new Set(a.slice(0, 40)).size, 40);
  assert.strictEqual(a[40], a[0]);
  assert.strictEqual(a[0], '60:01');
  assert.notDeepStrictEqual(a.slice(0, 40), a.slice(0, 40).sort());
  const p = page(month);
  assert.match(p.all(), /^Typical month/);
  assert.match(p.tap('again').all(), /^Month 2 of 40/);
});

test('another bid or seniority, another order: no group of months comes late for everybody', () => {
  const month = (s) => ({ credit: 3600 + s }), marked = (s) => s % 4 === 2;      // 10 of 40, never the typical one
  const seen = (more) => { const p = page(month, more), out = []; for (let i = 0; i < 40; i++) { const t = p.all().match(/(\d+):(\d\d) credit/); out.push(t[1] * 60 + +t[2] - 3600); p.tap('again'); } return out; };
  const all = Array.from({ length: 30 }, (_, i) => seen(i < 15 ? { set: true, rank: i + 1 } : { filters: [Object.assign(LINE(3), { params: { value: i } })] }));
  assert.strictEqual(new Set(all.map(String)).size, 30);
  for (const o of all) { assert.strictEqual(o[0], 1); assert.strictEqual(new Set(o).size, 40); }
  const share = all.reduce((n, o) => n + o.slice(1, 11).filter(marked).length, 0) / 300;
  assert.ok(Math.abs(share - 10 / 39) < 0.06, 'share in places 2 to 11: ' + share);
  const withId = (id) => seen({ filters: [Object.assign(LINE(3), { id })] });
  assert.deepStrictEqual(withId(1), withId(8), 'the id of a line changes nothing');
});

test('a day off in 14 of 40 months is off in 14 of a full round, spread over it; the sheet says 14', () => {
  const p = page((s) => ({ trips: s <= 26 ? [at(5)] : [at(20)] }), { set: true }), off = [];      // the typical ones come first, all at work
  for (let i = 0; i < 40; i++) { off.push(/Jan 5, hard to get off, off/.test(p.html())); p.tap('again'); }
  assert.strictEqual(off.filter(Boolean).length, 14);
  assert.ok(off.slice(0, 20).filter(Boolean).length >= 4, 'not all at the end');
  p.tap('day 2027-01-05');
  assert.match(p.sheet(), /^Tuesday Jan 5 About 30 % if you ask for it first\. 14 of 40 months off with your bid as it is now\./);
  p.tap('off 2027-01-05'); assert.match(p.html(), /Jan 5, hard to get off, off/);
  p.tap('work 2027-01-05'); assert.match(p.html(), /Jan 5, hard to get off, working/);
  p.tap('ask 2027-01-05'); assert.deepStrictEqual(p.asked, ['2027-01-05']);
});

test('nothing to jump to: greyed; in Standing no asking for a date', () => {
  const p = page({ trips: [at(5)] }, { set: true, standing: true }).tap('day 2027-01-05');
  assert.match(p.sheetHtml(), /data-sim="off 2027-01-05" disabled/);
  assert.match(p.sheetHtml(), /data-sim="work 2027-01-05">/);
  assert.doesNotMatch(p.sheetHtml(), /data-sim="ask/);
  assert.match(p.sheet(), /dates only fit one month/);
});

test('a dot only on hard days, on all of them after the three dots; none without a seniority', () => {
  const dots = (p) => (p.html().split('sim-month')[1].match(/<i style/g) || []).length, p = page({}, { set: true });
  assert.strictEqual(dots(p), 1);
  assert.strictEqual(dots(p.tap('dots')), 31);
  assert.match(p.html(), /aria-label="Jan 5, hard to get off, off"/);
  const none = page({}, { lines: [{ n: 1, kind: 'award', shown: 0.4 }] });
  assert.doesNotMatch(none.html(), /data-sim="(day|dots)/);
  assert.strictEqual(none.sim.line(1).odds, null);
});

test('the chance of a line in words', () => {
  const p = page({}, { set: true, lines: [{ n: 1, kind: 'off', of: 8, shown: 0.62 }, { n: 2, kind: 'award', shown: 0.71 }, { n: 3, kind: 'award', shown: null }] });
  assert.deepStrictEqual([1, 2, 3].map((n) => p.sim.line(n).odds).map((o) => o.percent + ' | ' + o.text), ['About 60 % | Usually 5 of 8 days off.', 'About 70 % | You get one in about 7 of 10 months.', 'Not needed | Your month is usually full before this line.']);
});

test('about as likely reserve, no full line, no numbers for the category', () => {
  const how = (o) => page({}, o).tap('how').sheet();
  assert.doesNotMatch(how({ rank: 20 }), /reserve/);
  assert.match(how({ rank: 21 }), /At this seniority reserve is about as likely\. If you do get a regular line, it could be this\./);
  assert.match(how({ category: cat({ name: 'SEA-330-CA', known: false }) }), /No numbers for SEA 330 CA yet/);
  assert.match(page({ full: false }).all(), /No full line is possible .* Credit window$/);
  assert.match(page({ full: false, reserve: true }).all(), /Reserve Bid Group/);
});

test('rest: said behind ⓘ; what couldn\'t be checked has a ⚠ on the page too', () => {
  const duty = (d, more) => at(d, Object.assign({ duties: [{ a: 0, b: 600, fdp: 540, blk: 300 }] }, more)), ok = page({ trips: [duty(1), duty(4)] });
  assert.doesNotMatch(ok.all(), /⚠|Legal/);
  assert.match(ok.tap('how').sheet(), /Rest: .*Trips from last month are not counted\./);
  const blind = page({ trips: [duty(1), duty(4, { duties: null })] });
  assert.match(blind.all(), /⚠/);
  assert.match(blind.tap('how').sheet(), /⚠ Not checked: the duty times of #7 aren’t known\./);
  const other = page({ trips: [duty(9)] }, { taken: [{ start: Date.UTC(2027, 0, 5) / 6e4, end: Date.UTC(2027, 0, 6) / 6e4, duty: true }] });
  assert.match(other.all(), /⚠/);
  assert.match(other.tap('how').sheet(), /⚠ Partly checked: the hours of your training and other days aren’t known\./);
});
