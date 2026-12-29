'use strict';

// Bid deadlines → an .ics file: key items still ahead, two alarms, ids that stay the same.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const from = html.indexOf('  var MONTHLY_TIMELINE = ['), to = html.indexOf('  window.openMonthlyTimeline = function');
function load(now, start, end) {
  const c = { PB: { escapeHtml: String }, _appStateRef: { bidPeriodStart: start, bidPeriodEnd: end } };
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
  assert.deepStrictEqual(load('2026-10-01T09:00:00', '2026-10-01', '2026-10-30').titles(), all);
  assert.deepStrictEqual(load('2026-10-11T23:30:00', '2026-10-01', '2026-10-30').titles(), all.slice(1));
  assert.deepStrictEqual(load('2026-10-21T09:00:00', '2026-10-01', '2026-10-30').titles(), []);
  assert.deepStrictEqual(load('2026-10-01T09:00:00').titles(), []);
});

test('the file: all-day events, 18:00 the evening before and 08:00 on the day, wherever the pilot is', () => {
  const t = load('2026-10-10T09:00:00', '2026-10-01', '2026-10-30').ics();
  assert.match(t, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(t, /DTSTART;VALUE=DATE:20261011\r\nDTEND;VALUE=DATE:20261012\r\nSUMMARY:Line bidding closes\r\nDESCRIPTION:On the 11th @ 1800E\r\n/);
  assert.deepStrictEqual(many(t, 'TRIGGER'), ['-PT6H', 'PT8H', '-PT6H', 'PT8H', '-PT6H', 'PT8H', '-PT6H', 'PT8H']);
  assert.ok(many(t, 'DESCRIPTION').includes('Tomorrow: Line bidding closes') && many(t, 'DESCRIPTION').includes('Today: Line bidding closes'));
  assert.strictEqual(many(t, 'BEGIN').length, many(t, 'END').length);
});

test('added twice: the same ids, all different from each other; another month has its own', () => {
  const ids = (now, start, end) => many(load(now, start, end).ics(), 'UID'), a = ids('2026-10-01T09:00:00', '2026-10-01', '2026-10-30');
  assert.strictEqual(new Set(a).size, 5);
  assert.deepStrictEqual(ids('2026-10-06T20:00:00', '2026-10-01', '2026-10-30'), a.slice(1));
  assert.ok(ids('2026-04-01T09:00:00', '2026-04-01', '2026-04-30').every((x) => !a.includes(x)));
});

test('lines end in CRLF, none over 75 bytes; commas, semicolons, line ends and accents survive', () => {
  const c = load('2026-10-01T09:00:00', '2026-10-01', '2026-10-30');
  const t = c.ics() + c.deadlinesIcs([{ date: new Date(2026, 11, 31), title: 'Ä, b; c', detail: 'x\\y\n' + 'é—'.repeat(60) }], new Date(0));
  assert.ok(!/[^\r]\n/.test(t));
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.deepStrictEqual(many(t, 'SUMMARY').pop(), 'Ä\\, b\\; c');
  assert.ok(unfold(t).includes('DESCRIPTION:x\\\\y\\n' + 'é—'.repeat(60) + '\r\n'));
  assert.match(t, /DTEND;VALUE=DATE:20270101/);
});
