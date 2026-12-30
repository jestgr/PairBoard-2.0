'use strict';

// Bid deadlines → an .ics file: key items still ahead, two alarms, ids that stay the same.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const from = html.indexOf('  var MONTHLY_TIMELINE = ['), to = html.indexOf('  window.openMonthlyTimeline = function');
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// bid month: the one named, or (as in most tests) the month after `now`
function load(now, start, end, month) {
  if (month === undefined) month = MON[(+now.slice(5, 7)) % 12];
  const c = { PB: { escapeHtml: String }, _appStateRef: { bidPeriodStart: start, bidPeriodEnd: end, bidMonth: month } };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(`{ const R = Date; Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(${JSON.stringify(now)}); } }; }\n` + html.slice(from, to), c);
  c.ics = () => c.deadlinesIcs(c.deadlinesAhead(), new Date('2026-10-05T12:00:00Z'));
  c.titles = () => Array.from(c.deadlinesAhead(), (d) => [d.date.getDate(), d.title]);
  return c;
}
const unfold = (t) => t.replace(/\r\n /g, '');
const many = (t, name) => [...unfold(t).matchAll(new RegExp('^' + name + ':(.*)\\r$', 'gm'))].map((m) => m[1]);

test('key items of today and later; one event a row, named after its first key item', () => {
  const all = [[4, 'Bid packages distributed electronically'], [11, 'Line bidding closes'], [19, 'Reserve Golden X-Day bidding closes'], [19, 'Reserve Golden X-Day awards published'], [20, 'Daily next bid period PCS process begins']];
  assert.deepStrictEqual(load('2026-10-01T09:00:00', '2026-10-31', '2026-11-29').titles(), all);
  assert.deepStrictEqual(load('2026-10-11T23:30:00', '2026-10-31', '2026-11-29').titles(), all.slice(1));
  assert.deepStrictEqual(load('2026-10-21T09:00:00', '2026-10-31', '2026-11-29').titles(), []);
  assert.deepStrictEqual(load('2026-10-01T09:00:00').titles(), []);
});

test('the file: all-day events, 18:00 the evening before and 08:00 on the day, wherever the pilot is', () => {
  const t = load('2026-10-10T09:00:00', '2026-10-31', '2026-11-29').ics();
  assert.match(t, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(t, /DTSTART;VALUE=DATE:20261011\r\nDTEND;VALUE=DATE:20261012\r\nSUMMARY:Line bidding closes\r\nDESCRIPTION:On the 11th @ 1800E\r\n/);
  assert.deepStrictEqual(many(t, 'TRIGGER'), ['-PT6H', 'PT8H', '-PT6H', 'PT8H', '-PT6H', 'PT8H', '-PT6H', 'PT8H']);
  assert.ok(many(t, 'DESCRIPTION').includes('Tomorrow: Line bidding closes') && many(t, 'DESCRIPTION').includes('Today: Line bidding closes'));
  assert.strictEqual(many(t, 'BEGIN').length, many(t, 'END').length);
});

test('added twice: the same ids, all different from each other; another month has its own', () => {
  const ids = (now, start, end) => many(load(now, start, end).ics(), 'UID'), a = ids('2026-10-01T09:00:00', '2026-10-31', '2026-11-29');
  assert.strictEqual(new Set(a).size, 5);
  assert.deepStrictEqual(ids('2026-10-06T20:00:00', '2026-10-31', '2026-11-29'), a.slice(1));
  assert.ok(ids('2026-04-01T09:00:00', '2026-05-01', '2026-05-30').every((x) => !a.includes(x)));
});

test('lines end in CRLF, none over 75 bytes; commas, semicolons, line ends and accents survive', () => {
  const c = load('2026-10-01T09:00:00', '2026-10-31', '2026-11-29');
  const t = c.ics() + c.deadlinesIcs([{ date: new Date(2026, 11, 31), title: 'Ä, b; c', detail: 'x\\y\n' + 'é—'.repeat(60) }], new Date(0));
  assert.ok(!/[^\r]\n/.test(t));
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.deepStrictEqual(many(t, 'SUMMARY').pop(), 'Ä\\, b\\; c');
  assert.ok(unfold(t).includes('DESCRIPTION:x\\\\y\\n' + 'é—'.repeat(60) + '\r\n'));
  assert.match(t, /DTEND;VALUE=DATE:20270101/);
});

// First and last day of the twelve bid periods, and the same as whole months (a real December package says 1 – 31 Dec)
const PERIODS = { JAN: ['2026-12-31', '2027-01-30'], FEB: ['2027-01-31', '2027-03-01'], MAR: ['2027-03-02', '2027-03-31'], APR: ['2027-04-01', '2027-04-30'], MAY: ['2027-05-01', '2027-05-30'],
  JUN: ['2027-05-31', '2027-06-29'], JUL: ['2027-06-30', '2027-07-30'], AUG: ['2027-07-31', '2027-08-30'], SEP: ['2027-08-31', '2027-09-30'], OCT: ['2027-10-01', '2027-10-30'],
  NOV: ['2027-10-31', '2027-11-29'], DEC: ['2027-11-30', '2027-12-30'] };
// … and the periods of the contract's table (v2.0.33)
const TABLE = { JAN: ['2027-01-01', '2027-01-30'], FEB: ['2027-01-31', '2027-03-01'], MAR: ['2027-03-02', '2027-03-31'], APR: ['2027-04-01', '2027-05-01'], MAY: ['2027-05-02', '2027-06-01'],
  JUN: ['2027-06-02', '2027-07-01'], JUL: ['2027-07-02', '2027-07-31'], AUG: ['2027-08-01', '2027-08-30'], SEP: ['2027-08-31', '2027-09-30'], OCT: ['2027-10-01', '2027-10-31'],
  NOV: ['2027-11-01', '2027-11-30'], DEC: ['2027-12-01', '2027-12-31'] };
const ymd = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');

test('all twelve bid months: the 1st to the 20th are in the calendar month before; January\'s in December of the year before', () => {
  MON.forEach((m, i) => {
    const before = i ? '2027-' + i : '2026-12', whole = ['2027-' + String(i + 1).padStart(2, '0') + '-01', ymd(new Date(2027, i + 1, 0))];
    for (const [start, end] of [PERIODS[m], TABLE[m], whole]) {
      const c = load('2026-06-01T09:00:00', start, end, m);
      assert.deepStrictEqual([1, 4, 11, 17, 19, 20].map((a) => ymd(c.resolveAnchorDate(a))), [1, 4, 11, 17, 19, 20].map((a) => before + '-' + a), m + ' from ' + start);
      assert.strictEqual(ymd(c.resolveAnchorDate(31)), end.replace(/-0/g, '-'), m + ': the bank deadline is the last day of the period');
      assert.deepStrictEqual(Array.from(c.deadlinesAhead(), (d) => ymd(d.date)), [4, 11, 19, 19, 20].map((a) => before + '-' + a));
    }
  });
});

test('no bid month, or no period to take the year from: no dates and no button', () => {
  for (const [start, end, month] of [['2027-01-01', '2027-01-31', null], ['2027-01-01', '2027-01-31', ''], ['2027-01-01', '2027-01-31', 'XXX'], [null, null, 'JAN'], ['x', 'y', 'JAN']]) {
    const c = load('2026-12-01T09:00:00', start, end, month);
    assert.deepStrictEqual([1, 11, 20, 31].map((a) => c.resolveAnchorDate(a)), [null, null, null, null], String([start, month]));
    assert.ok(!c.calendarRow().includes('<button'));
  }
});
