'use strict';

// The day picker: the bid period as a month calendar, hard days dotted, days after it marked; a range by two taps.

const test = require('node:test');
const assert = require('node:assert');
const { between, load } = require('./mybid_page.js');

const { PB } = load();
function picker(odds) {
  const c = { PB: Object.assign({}, PB, { simPage: { dayOdds: () => odds || {}, dayWord: (p) => (p < 0.35 ? 'hard to get off' : 'uncertain') }, chance: { color: () => '#123456' }, escapeHtml: String }),
    window: { _appStateRef: { bidPeriodStart: '2027-01-31', bidPeriodEnd: '2027-03-01', pairings: [{ days: 2 }, { days: 3 }] } } };
  const code = '  ' + between('// The bid period\'s days, and `extra` days after it', '  function preferOffWire() {');
  return new Function(...Object.keys(c), code + '\nreturn { dayGrid, tapRange };')(...Object.values(c));
}
const buttons = (html) => [...html.matchAll(/<button type="button" data-day="([^"]+)"[^>]*class="([^"]*)" aria-pressed="(\w+)" aria-label="([^"]*)"/g)].map((m) => ({ day: m[1], cls: m[2].trim(), on: m[3] === 'true', say: m[4] }));

test('every day of the period and as many after it as a trip can last, under its weekday', () => {
  const html = picker().dayGrid({ dates: [] }, 'x'), b = buttons(html);
  assert.deepStrictEqual([b[0].day, b.length, b[b.length - 1].day], ['2027-01-31', 32, '2027-03-03']);
  assert.deepStrictEqual(b.filter((x) => x.cls === 'day-after').map((x) => x.day), ['2027-03-02', '2027-03-03']);
  assert.match(b[31].say, /^Mar 3, Wednesday, after the bid period$/);
  assert.strictEqual((html.match(/<span><\/span>/g) || []).length, 0);      // Jan 31 is a Sunday
});

test('hard days have a dot and say so; the order of the taps shows; a date of another month stays to take out', () => {
  const html = picker({ '2027-02-05': 0.2, '2027-02-06': 0.9 }).dayGrid({ dates: ['2027-02-06', '2027-02-05', '2027-06-01'], ranked: true }, 'x'), b = buttons(html), of = (k) => b.find((x) => x.day === k);
  assert.match(of('2027-02-05').say, /number 2, hard to get off/);
  assert.match(of('2027-02-06').say, /number 1$/);
  assert.strictEqual((html.match(/<i style/g) || []).length, 1);
  assert.match(html, /day-old" data-day="2027-06-01"/);
});

test('a range: first and last in either order, the days between are in, a third tap starts again', () => {
  const p = picker(), o = {};
  p.tapRange(o, '2027-02-10'); p.tapRange(o, '2027-02-07');
  assert.deepStrictEqual(o, { start: '2027-02-07', end: '2027-02-10' });
  assert.deepStrictEqual(buttons(p.dayGrid(o, 'x')).filter((x) => x.on).map((x) => x.day.slice(8) + x.cls), ['07', '08day-in', '09day-in', '10']);
  p.tapRange(o, '2027-02-20');
  assert.deepStrictEqual(o, { start: '2027-02-20', end: '' });
  p.tapRange(o, '2027-02-20');
  assert.strictEqual(o.end, '2027-02-20');
});
