'use strict';

// Res Coverage import: dates that don't exist, and a date read twice.

const test = require('node:test');
const assert = require('node:assert');
const { app } = require('./coverage_page.js');

const plain = (v) => JSON.parse(JSON.stringify(v));
const numbers = (a, k) => plain(a.rc.getState().months[k].days).map((d) => [d.date, d.reqd, d.avail, d.margin]);

test('a date that doesn\'t exist is left out and named', () => {
  const a = app([2027, 2, 5]);
  a.paste('27FEB 9 7\n28FEB 9 7\n29FEB 9 7\n30FEB 9 7\n31FEB 9 7\n01MAR 9 7');
  assert.deepStrictEqual(a.dates('current'), ['27FEB', '28FEB', '01MAR']);
  assert.match(a.said.at(-1), /Imported 3 days.*29FEB, 30FEB, 31FEB/);
  const b = app([2026, 11, 5]);
  b.paste('00NOV 9 7\n30NOV 9 7\n31NOV 9 7\n45NOV 9 7');
  assert.deepStrictEqual(b.dates('current'), ['30NOV']);
  assert.match(b.said.at(-1), /00NOV, 31NOV, 45NOV/);
});

test('29FEB exists in a leap year, also seen from the year before', () => {
  for (const today of [[2028, 2, 5], [2027, 12, 31]]) assert.deepStrictEqual(app(today).rc.parseCoverageText('29FEB 9 7').days.length, 1);
});

test('nothing but dates that don\'t exist: nothing changes, and it says why', () => {
  const a = app([2027, 2, 5]);
  a.paste('10FEB 9 7'); a.paste('30FEB 9 7');
  assert.deepStrictEqual(a.dates('current'), ['10FEB']);
  assert.match(a.said.at(-1), /Nothing imported.*30FEB/);
});

test('twice with different numbers: no numbers, named, no verdict until corrected', () => {
  const a = app([2026, 11, 5]);
  a.paste('09NOV 1 9\n10NOV 1 9\n10NOV 9 1\n10NOV 1 9\n11NOV 2 8');
  assert.deepStrictEqual(numbers(a, 'current'), [['09NOV', 1, 9, 8], ['10NOV', null, null, null], ['11NOV', 2, 8, 6]]);
  assert.match(a.said.at(-1), /10NOV/); assert.doesNotMatch(a.said.at(-1), /09NOV|11NOV/);
  a.rc.setTradeAction('10NOV', 'drop');
  assert.match(a.html(), /NO VERDICT/);
  const again = app([2026, 11, 5], a.disk);                                 // after a restart too
  assert.match(again.html(), /NO VERDICT/);
  again.rc.updateDayValue('current', '10NOV', 'reqd', '1');
  assert.match(again.html(), /NO VERDICT/);
  again.rc.updateDayValue('current', '10NOV', 'avail', '9');
  assert.match(again.html(), /SHOULD GO THROUGH/);
});

test('twice with the same numbers is fine, however the day is written', () => {
  const a = app([2026, 11, 5]);
  a.paste('05NOV 1 9\n5NOV 1 9\nO5NOV | 1 | 9');
  assert.deepStrictEqual(numbers(a, 'current'), [['05NOV', 1, 9, 8]]);
  assert.strictEqual(a.said.at(-1), 'Imported 1 days for NOV coverage.');
});

test('what was left out is also said after the month question', () => {
  const a = app([2026, 12, 29]);
  a.paste('05APR 9 7\n31APR 9 7\n06APR 9 7\n06APR 9 8');
  a.rc.answerImport('next');
  assert.match(a.said.at(-1), /31APR/); assert.match(a.said.at(-1), /06APR/);
});
