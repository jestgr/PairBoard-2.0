'use strict';

// The rotation view: what it says (model) and draws (html). Made-up trips only.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, html: page } = require('./rotation_page.js');
const { make, LONG, FLOWN } = require('./make_trip.js');

const c = load(), today = new Date(2026, 11, 28);
const read = (t, o) => c.one(typeof t === 'string' ? t : make(c, t), Object.assign({ today: new Date(+t.start?.slice(0, 4) || 2026, (+t.start?.slice(5, 7) || 12) - 1, 1) }, o));
const view = (t, o) => c.RV.model({ trip: c.RC.fromText(read(t, o)) });
const versus = (a, b) => { const p = c.RC.fromText(read(a)), f = c.RC.fromText(read(b)), res = c.RC.compare(p, f); return { res, v: c.RV.model({ trip: f, res }) }; };
const text = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const day = (h, i) => h.split('<details')[i + 1].split('</details>')[0];
const clean = (h) => assert.ok(!/NaN|undefined|Infinity|null|\[object/.test(h), (h.match(/.{40}(NaN|undefined|Infinity|null|\[object).{20}/) || [])[0]);
// no two airport names closer than 27 px on a 300 px bar
const apart = (v) => v.days.forEach((d) => { const s = (d.bar || d.planned || { stops: [] }).stops; s.forEach((p, i) => { assert.ok(p.x >= 5 && p.x <= 95, 'in the card'); if (i) assert.ok(p.x - s[i - 1].x >= 9, d.words); }); });

test('the drawings\' trip: head, days, bars to scale', () => {
  const v = view(LONG);
  assert.deepStrictEqual(plain([v.number, v.dates, v.sub, v.complete, v.scale]), ['4821', '4–8 Jan', '5 days · 11 legs', true, 960]);
  assert.deepStrictEqual(plain(v.days.map((d) => [d.report, d.release])), [['10:15', '16:10'], ['07:00', '16:30'], ['10:00', '16:15'], ['14:00', '23:20'], ['15:00', '17:35']]);
  const b = v.days[1].bar;
  assert.deepStrictEqual(plain([b.duty, b.sched, b.abs, v.days[1].limit.left]), [540, 750, 900, 210]);
  assert.deepStrictEqual(plain(b.legs.map((l) => [l.from, l.to])), [[45, 135], [200, 270], [320, 395], [470, 540]]);
  assert.deepStrictEqual(plain(b.stops.map((s) => [s.code, s.time])).filter((s) => s[1]), [['MSY', '07:45'], ['BNA', '16:00']], 'first out, last in');
  assert.deepStrictEqual(plain(v.days[1].night), { city: 'BNA', rest: 1050, was: null });
  assert.strictEqual(v.days[4].night, null);
  const h = c.RV.html(v);
  clean(h); apart(v);
  assert.match(text(day(h, 1)), /19:30L block-in limit/);
  assert.match(text(day(h, 1)), /Block in by 19:30L · max 22:00L · 3:30 left/);
  assert.match(text(day(h, 1)), /FDP 9:00 of 12:30, max 15:00/);
  assert.match(text(day(h, 1)), /Hotel HOTEL NAME/);
  assert.match(h, /rv-leg rv-leg--dh/);
  assert.ok(!/<details[^>]* open/.test(h), 'all days closed');
  assert.ok(!/owed|legal/i.test(h));
});

test('the words of a day say what the bar shows', () => {
  const w = view(LONG).days[2].words;
  assert.strictEqual(w, 'Day 3, Wed 6 Jan. Report 10:00, release 16:15. deadhead BNA 10:45 to ATL 12:55, ATL 14:20 to DEN 15:45. Duty 6:45 of 13:30, absolute max 16:00, block in by 22:30 local, 6:45 left.');
});

const credit = (t) => { const h = c.RV.html(view(t)); return [/class="rv-parts"/.test(h), text(h.slice(h.lastIndexOf('rv-card') - 12))]; };
test('the credit bar: the parts are the flying plus the line above REGULAR', () => {
  // 11:40 block + 0:21 under + 2:05 deadhead + 0:09 under + 1:10 TRP + 0:35 ADG = 16:00
  let [bar, words] = credit({ start: '2027-01-04', trp: 70, adg: 35, days: [
    { report: '0700', limits: '13.00/15.00', legs: ['1 JFK 0800 LAX 5.50 0.12'] },
    { report: '0700', limits: '13.00/15.00', legs: ['2 LAX 0800 ATL 4.00 0.09', '3 ATL 1630 JFK 1.50'] },
    { report: '0900', limits: null, legs: ['D4 JFK 1000 ATL 2.05 0.09'] }] });
  assert.strictEqual(bar, true);
  assert.match(words, /Credit 16:00 .*Block 11:40 Minutes under 0:30 Deadhead 2:05 TRP 1:10 ADG 0:35 $/);
  // only ADG, and no deadhead: 1:15 + 1:10 + 0:04 + 2:46 = 5:15
  [bar, words] = credit({ start: '2027-01-04', adg: 166, days: [{ report: '0700', limits: '13.00/15.00', legs: ['1 JFK 0800 BOS 1.15 0.04', '2 BOS 1000 JFK 1.10'] }] });
  assert.strictEqual(bar, true);
  assert.match(words, /Credit 5:15 .*Block 2:25 Minutes under 0:04 ADG 2:46 $/);
  assert.match(credit(LONG)[1], /Credit 26:15 .*Block 18:45 Deadhead 1:10 ADG 6:20 $/);
});

test('the credit box: parts that don\'t add up: no bar, and it says so', () => {
  const [bar, words] = credit(Object.assign({}, LONG, { tl: 1576 }));
  assert.strictEqual(bar, false);
  assert.match(words, /Credit 26:16.*Block 18:45.*ADG 6:20/, 'the plain figures stay');
  assert.match(words, /The parts don't add up to the credit/);
  assert.ok(!/don't add up/.test(credit(LONG)[1]));
});

// ── The limit as a clock time: report + scheduled maximum, at the airport where the duty ends ──
const limit = (t) => { const v = view(t), h = c.RV.html(v); clean(h); const d = day(h, 0); return { under: text(d.split('</summary>')[0].split('aria-hidden="true">')[1]), open: text(d.split('</summary>')[1]), words: v.days[0].words, d }; };
const lim = (start, report, limits, legs, o) => limit({ start, days: [Object.assign({ report, limits, legs }, o)] });

test('block-in limit: a day ending farther west and farther east', () => {
  let l = lim('2027-02-10', '1015', '13.30/16.00', ['1 JFK 1115 LAX 6.00']);               // 23:45 in New York
  assert.match(l.under, /20:45L block-in limit/);
  assert.match(l.open, /FDP 7:00 of 13:30, max 16:00 Block in by 20:45L · max 23:15L · 6:30 left/);
  assert.match(l.words, /block in by 20:45 local, 6:30 left/);
  assert.match(l.under, /report 10:15L · release 14:45L/);
  l = lim('2027-02-10', '0600', '12.00/14.00', ['1 LAX 0700 JFK 5.10']);                   // 18:00 in Los Angeles
  assert.match(l.under, /21:00L block-in limit/);
  assert.match(l.open, /Block in by 21:00L · max 23:00L · 5:50 left/);
  assert.ok(!/to limit/.test(l.under + l.open + l.words));
});

test('block-in limit: past midnight has its own "+1"', () => {
  let l = lim('2027-02-10', '1400', '11.30/14.00', ['1 DEN 1445 MSP 2.00', '2 MSP 1905 BOS 2.45']);      // in at 22:50, limit 01:30 in Denver
  assert.match(l.under, /release 23:20L/);
  assert.match(l.under, /03:30L \+1 block-in limit/);
  assert.match(l.open, /Block in by 03:30L \+1 · max 06:00L \+1 · 4:40 left/);
  l = lim('2027-02-10', '0950', '13.00/14.30', ['1 JFK 1100 ATL 2.30']);
  assert.match(l.open, /Block in by 22:50L · max 00:20L \+1 · /);
});

test('block-in limit: the night the clocks change, and when only the limit lies behind it', () => {
  assert.match(lim('2027-03-13', '2230', '9.00/11.00', ['1 JFK 2330 MIA 3.10']).open, /Block in by 08:30L \+1 · max 10:30L \+1 · 4:50 left/);
  assert.match(lim('2027-03-13', '1800', '9.00/11.00', ['1 JFK 1900 MIA 3.10']).open, /Block in by 04:00L \+1 · max 06:00L \+1 · 4:50 left/);
  assert.match(lim('2027-11-06', '2230', '9.00/11.00', ['1 JFK 2330 MIA 3.10']).open, /Block in by 06:30L \+1 · max 08:30L \+1 · 4:50 left/);
});

test('block-in limit: past the scheduled and past the absolute maximum', () => {
  const legs = ['1 JFK 0700 LAX 6.00', '2 LAX 1100 SEA 2.50'];                             // FDP 10:50, in at 13:50 in Seattle
  let l = lim('2027-02-10', '0600', '10.00/12.00', legs);
  for (const x of [l.under, l.open]) assert.match(x, /[Bb]lock-in limit 13:00L, 0:50 past · absolute max 15:00L, 1:10 left/);
  assert.match(l.words, /block-in limit 13:00 local, 0:50 past, absolute max 15:00 local, 1:10 left/);
  assert.match(l.d, /rv-past/);
  l = lim('2027-02-10', '0600', '8.00/10.00', legs);
  for (const x of [l.under, l.open]) assert.match(x, /[Bb]lock-in limit 11:00L, 2:50 past · absolute max 13:00L, 0:50 past/);
  l = lim('2027-02-10', '0600', '10.50/12.00', legs);                                      // to the minute: not past
  assert.match(l.open, /Block in by 13:50L · max 15:00L · 0:00 left/);
  assert.ok(!/rv-past/.test(l.d));
});

test('block-in limit: zone not known: only the time left', () => {
  const t = make(c, { start: '2027-02-10', days: [{ report: '1015', limits: '13.30/16.00', legs: ['1 JFK 1115 ATL 2.35'] }] });
  for (const s of [t.replace('ATL.', 'QQQ.'), t.replace(' JFK ', ' QQQ ')]) {
    const l = limit(s);
    assert.match(l.open, /9:55 left to the block-in limit/);
    assert.ok(!/Block in by|\d L|limit \d/.test(l.open + l.under), l.open + l.under);
  }
});

test('block-in limit: a deadhead after the duty: the airport where the duty ended, named', () => {
  const legs = ['1 JFK 1115 ATL 2.35', 'D20 ATL 1505 DEN 3.25'];
  assert.match(lim('2027-02-10', '1015', '13.30/16.00', legs, { fdp: '3.35' }).open, /Block in at ATL by 23:45L · max 02:15L \+1 · 9:55 left/);
  assert.match(lim('2027-02-10', '1015', '13.30/16.00', legs).open, /Block in by 21:45L · max 00:15L \+1 · /);
});

test('without limits in the text: no line, no limit; without a report: said, and no limits', () => {
  const t = JSON.parse(JSON.stringify(LONG));
  t.days.forEach((d) => { d.limits = null; });
  let h = c.RV.html(view(t));
  assert.ok(!/rv-max|rv-ext|limit/.test(h)); clean(h);
  const r = read(make(c, LONG).replace(/ACTUAL REPORT TIME 0700\/05/, ''));
  h = c.RV.html(c.RV.model({ trip: c.RC.fromText(r) }));
  assert.match(text(day(h, 1)), /report not read/);
  assert.ok(!/rv-max/.test(day(h, 1))); clean(h);
});

test('seats with other limits: both said, no line drawn', () => {
  const { FULL_AB } = require('./trips.js');
  const h = c.RV.html(view(FULL_AB));
  assert.match(text(h), /The limits differ: seat A 12:30, max 15:00; seat B 11:30, max 14:00/);
  assert.ok(!/rv-max/.test(h));
});

test('a reading that isn\'t complete is said at the top, and the day is marked while closed', () => {
  const r = read(make(c, LONG).replace('877 ATL 1550', '877 ATL 1551'));
  const h = c.RV.html(c.RV.model({ trip: c.RC.fromText(r) }));
  assert.ok(h.indexOf('Not read completely') > 0 && h.indexOf('Not read completely') < h.indexOf('<svg'), 'before the map and the days');
  assert.match(h, /Marked “check”: day 2\./);
  assert.match(day(h, 1).split('</summary>')[0], /rv-tag--check">check/);
  assert.match(day(h, 1), /check the reading/);
  assert.ok(!/rv-tag/.test(day(h, 0)));
});

test('rerouted: the line at the top, tags, planned bars, new airports, both times', () => {
  const { res, v } = versus(LONG, FLOWN), h = c.RV.html(v);
  clean(h); apart(v);
  assert.strictEqual(c.RV.headline(res).title, 'Rerouted on days 2 and 3: overnight in RDU, not BNA');
  assert.deepStrictEqual(plain(v.days.map((d) => d.tag)), [null, 'rerouted', 'rerouted', null, null]);
  assert.deepStrictEqual(plain(v.days.map((d) => !!d.planned)), [false, true, true, false, false]);
  assert.deepStrictEqual(plain(v.days[1].fresh), ['RDU']);
  assert.match(day(h, 1), /class="rv-new">RDU/);
  const closed = text(day(h, 1).split('</summary>')[0].split('aria-hidden="true">')[1]);
  assert.match(closed, /report 07:00L · release 18:00L/, 'a rerouted day shows both when closed');
  assert.match(text(h), /RDU night 15:15 rest was 17:30/);
  assert.match(text(day(h, 1)), /Planned 877 ATL 15:50 → BNA 16:00/);
  assert.match(text(day(h, 1)), /Flown 912 ATL 16:10 → RDU 17:30/);
  assert.match(text(day(h, 2)), /Report planned 10:00L, flown 09:15L/);
});

test('only moved times: the day stays quiet, the open day says what moved', () => {
  const t = JSON.parse(JSON.stringify(LONG));
  t.days[0].legs[1] = '2045 ATL 1512 MSY 1.35';
  const { v } = versus(LONG, t), h = c.RV.html(v);
  assert.deepStrictEqual(plain([v.days[0].tag, v.days[0].planned]), [null, null]);
  assert.match(text(day(h, 0)), /out 0:07 later, in 0:07 later/);
});

test('a day more and a day less', () => {
  const less = Object.assign({}, LONG, { days: LONG.days.slice(0, 4) });
  let { v } = versus(LONG, less);
  assert.deepStrictEqual(plain([v.days.length, v.days[4].tag]), [5, 'not flown']);
  clean(c.RV.html(v)); assert.match(v.dates, /4–7 Jan/);
  ({ v } = versus(less, LONG));
  assert.strictEqual(v.days[4].tag, 'extra day'); clean(c.RV.html(v));
});

test('a screenshot one character off: marked "check", never "changed"', () => {
  const f = c.RC.fromText(read(make(c, LONG).replace('1431 MSY', '1481 MSY'), { ocr: true })), p = c.RC.fromText(read(LONG));
  const v = c.RV.model({ trip: f, res: c.RC.compare(p, f) });
  assert.deepStrictEqual(plain([v.days[1].tag, v.days[1].check]), [null, true]);
  assert.match(text(c.RV.html(v)), /check with the screenshot: flight number/);
});

// ── Odd cases ──
const one = (legs, o) => Object.assign({ start: '2027-02-10', days: [Object.assign({ report: '0600', limits: '12.00/14.00', legs }, o)] }, {});
const odd = {
  'one short leg': one(['900 BOS 0700 JFK 1.10']),
  'six legs in a day': one(['1 ATL 0700 CHS 1.05', '2 CHS 0840 ATL 1.10', '3 ATL 1025 SAV 0.55', '4 SAV 1155 ATL 1.00', '5 ATL 1330 CHS 1.05', '6 CHS 1510 ATL 1.10'], { limits: '11.30/13.30' }),
  'all deadhead': one(['D100 JFK 0700 ATL 2.30', 'D200 ATL 1030 MSY 1.30'], { limits: null }),
  'seven days': { start: '2027-02-08', days: Array.from({ length: 7 }, (_, i) => ({ report: '0800', limits: '13.00/15.00', legs: [i % 2 ? '20 MSY 0900 ATL 1.30' : '10 ATL 0900 MSY 1.30'] })) },
};
for (const [name, t] of Object.entries(odd)) {
  test('odd case: ' + name, () => {
    const v = view(t), h = c.RV.html(v);
    clean(h); apart(v);
    assert.strictEqual(v.complete, true, JSON.stringify(read(t).checks.filter((x) => x.state !== 'ok')));
    assert.strictEqual(v.days.length, t.days.length);
    assert.strictEqual((h.match(/data-ocr|<script/g) || []).length, 0);
    if (name === 'one short leg') assert.match(v.sub, /^1 day · 1 leg$/);
    if (name === 'all deadhead') assert.ok(v.map.lines.every((l) => l.dh));
    if (name === 'seven days') assert.strictEqual(new Set(v.days.map((d) => d.color)).size, 7);
  });
}

test('odd case: a night duty over midnight has "+1"', () => {
  const v = view({ start: '2027-02-10', days: [{ report: '2130', limits: '11.00/13.00', legs: ['1 LAX 2230 JFK 5.10'] }] }), h = c.RV.html(v);
  assert.strictEqual(v.days[0].release, '07:10 +1');
  assert.match(text(h), /JFK 06:40 \+1/);
  assert.match(v.days[0].words, /to JFK 06:40 \+1/);
  assert.strictEqual(v.days[0].bar.legs[0].to - v.days[0].bar.legs[0].from, 310);
  const late = view({ start: '2027-02-10', days: [{ report: '2330', limits: null, legs: ['1 JFK 0030 MIA 3.00'] }] });
  assert.strictEqual(late.days[0].report, '23:30 −1');
});

test('odd case: the end of a month and of a year', () => {
  const two = (start) => view({ start, days: LONG.days.slice(0, 3) });
  assert.strictEqual(two('2027-01-30').dates, '30 Jan – 1 Feb');
  assert.strictEqual(two('2026-12-30').dates, '30 Dec 2026 – 1 Jan 2027');
  assert.strictEqual(two('2026-12-30').days[2].name, 'Fri 1 Jan');
});

test('odd case: the night the clocks change, bars have the real length', () => {
  const v = view({ start: '2027-03-13', days: [{ report: '2230', limits: '9.00/11.00', legs: ['1 JFK 2330 MIA 3.10'] }] });
  assert.deepStrictEqual(plain([v.complete, v.days[0].bar.legs[0].to - v.days[0].bar.legs[0].from, v.days[0].bar.duty]), [true, 190, 250]);
});

test('odd case: past the scheduled and past the absolute max, in words too', () => {
  const t = (limits) => { const v = view(one(['1 JFK 0700 LAX 6.00', '2 LAX 1100 SEA 2.50'], { limits })); return [v, c.RV.html(v)]; };
  let [v, h] = t('10.00/12.00');
  assert.deepStrictEqual(plain([v.days[0].bar.duty]), [650]);
  assert.match(text(h), /block-in limit 13:00L, 0:50 past/); assert.match(v.days[0].words, /0:50 past/);
  [v, h] = t('8.00/10.00');
  assert.match(text(h), /absolute max 13:00L, 0:50 past/);
  assert.ok(v.scale >= 650, 'the bar goes on'); clean(h);
});

// ── Map ──
test('map: every leg in its day\'s color, night stops with their day number', () => {
  const m = view(LONG).map;
  assert.strictEqual(m.lines.length, 11);
  assert.strictEqual(m.lines.filter((l) => l.dh).length, 1);
  assert.deepStrictEqual(plain(m.dots.filter((d) => d.nights.length).map((d) => [d.code, d.nights.map((n) => n.n)])), [['MSY', [1]], ['BNA', [2]], ['DEN', [3]], ['BOS', [4]]]);
  m.dots.forEach((d) => assert.ok(d.x > 0 && d.x < 390 && d.y > 0 && d.y < 226 && d.tx > 14 && d.tx < 376, d.code));
  assert.ok(m.states.length > 2000);
});

test('map: names don\'t cover each other, also with one airport three times', () => {
  const v = view({ start: '2027-02-08', days: [0, 1, 2, 3].map((i) => ({ report: '0800', limits: '13.00/15.00', legs: [['1 CHS 0900 ATL 1.10'], ['2 ATL 0900 SAV 1.00', '3 SAV 1100 ATL 1.05'], ['4 ATL 0900 BHM 0.55', '5 BHM 1030 ATL 1.00'], ['6 ATL 0900 CHS 1.10']][i] })) });
  assert.deepStrictEqual(plain(v.map.dots.find((d) => d.code === 'ATL').nights.map((n) => n.n)), [1, 2, 3]);
  const d = v.map.dots;
  d.forEach((a, i) => d.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.tx - b.tx) >= 28 || Math.abs(a.ty - b.ty) >= 12, a.code + ' ' + b.code)));
});

test('map: over the Pacific no line runs across the whole map', () => {
  const m = view({ start: '2027-02-08', days: [{ report: '0900', limits: null, legs: ['1 SEA 1100 HND 10.40'], off: 2 }, { report: '1500', limits: null, legs: ['2 HND 1700 HNL 7.10'] }] }).map;
  const x = Object.fromEntries(m.dots.map((d) => [d.code, d.x]));
  assert.ok(x.HND < x.HNL && x.HNL < x.SEA, 'Japan left, Hawaii between, Seattle right');
  assert.strictEqual(m.lines.length, 2);
});

test('map: around the world: the leg over the edge is drawn in two pieces, not back across', () => {
  const v = c.RV.model({ trip: c.RC.fromText(read({ start: '2027-02-08', days: [{ report: '0900', limits: null, legs: ['1 JFK 1100 FRA 7.30'] }, { report: '0900', limits: null, legs: ['2 FRA 1100 NRT 11.30'] }, { off: 2, report: '0900', limits: null, legs: ['3 NRT 1100 JFK 12.30'] }] })) });
  v.map.lines.forEach((l) => { const n = l.d.match(/-?[\d.]+/g).map(Number); assert.ok(Math.abs(n[4] - n[0]) < 280, l.d); });
});

test('map: an airport without a position is named, never drawn', () => {
  const t = c.RC.fromText(read(LONG));
  t.days[0].legs[1].arr = 'QQQ'; t.days[1].legs[0].dep = 'QQQ';
  const v = c.RV.model({ trip: t }), h = c.RV.html(v);
  assert.deepStrictEqual(plain(v.map.unknown), ['QQQ']);
  assert.strictEqual(v.map.lines.length, 9);
  assert.match(h, /Not on the map: QQQ/); clean(h);
  t.days.forEach((d) => d.legs.forEach((l) => { l.dep = l.arr = 'QQQ'; }));
  assert.ok(!/<svg viewBox="0 0 390/.test(c.RV.html(c.RV.model({ trip: t }))), 'no empty map');
});

test('map data: small, both sources named, positions where they should be', () => {
  const a = page.indexOf('// <map-data>'), block = page.slice(a, page.indexOf('// </map-data>'));
  assert.ok(block.length < 150 * 1024);
  assert.match(block, /Natural Earth.*OurAirports.*public domain/s);
  const at = {}, s = c.PB.mapData.airports;
  for (let i = 0; i < s.length; i += 9) at[s.substr(i, 3)] = [parseInt(s.substr(i + 3, 3), 36) / 100 - 90, parseInt(s.substr(i + 6, 3), 36) / 100 - 180];
  assert.ok(Object.keys(at).length > 1000);
  // from the FAA's and the countries' own airport pages, rounded
  for (const [code, lat, lon] of [['ATL', 33.64, -84.43], ['JFK', 40.64, -73.78], ['SEA', 47.45, -122.31], ['HNL', 21.32, -157.92], ['ANC', 61.17, -150], ['LHR', 51.47, -0.45], ['HND', 35.55, 139.78], ['SYD', -33.95, 151.18], ['PBI', 26.68, -80.1], ['DJT', 26.68, -80.1],
    ['BED', 42.47, -71.29], ['CLL', 30.59, -96.36], ['CPS', 38.57, -90.16], ['PTK', 42.67, -83.42]]) {
    assert.ok(Math.abs(at[code][0] - lat) < 0.03 && Math.abs(at[code][1] - lon) < 0.03, code + ' ' + at[code]);
  }
});

test('names, employee numbers and phone numbers are not in the view', () => {
  const { FULL_A, FULL_AB, PLANNED } = require('./trips.js');
  for (const t of [FULL_A, FULL_AB, FULL_A.replace('HOTEL NAME', 'HOTEL NAME 912-555-0100')]) {
    const r = c.one(t), f = c.RC.fromText(r), p = c.RC.fromPackage(c.pack(PLANNED).trips[0], r.start);
    for (const h of [c.RV.html(c.RV.model({ trip: f })), c.RV.html(c.RV.model({ trip: f, res: c.RC.compare(p, f) }))]) assert.ok(!/SAMPLE|EXAMPLE|99999|555|738A/.test(h));
  }
});

test('a trip from the bid package can be drawn too: bars, no limits', () => {
  const { PLANNED } = require('./trips.js');
  const h = c.RV.html(c.RV.model({ trip: c.RC.fromPackage(c.pack(PLANNED).trips[0], '2026-12-01') }));
  clean(h); assert.ok(!/rv-max/.test(h)); assert.match(h, /rv-leg/);
});
