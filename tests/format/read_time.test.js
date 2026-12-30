'use strict';

// PB.readTime: the one reader for times a pilot types. A dot or colon separates hours and minutes; never a guess.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, readTimeSource } = require('../reserve/reserve_page.js');

const box = { PB: {} };
vm.runInNewContext(readTimeSource, box);
const read = (kind) => (s) => box.PB.readTime(s, kind);
const each = (kind, list) => { for (const [s, want] of list) assert.strictEqual(read(kind)(s), want, kind + ' "' + s + '"'); };

test('hours: with and without a separator', () => {
  each('hours', [['.45', 45], [':45', 45], ['.05', 5], ['0.45', 45], ['5.75', null], ['5:90', null], ['5:30', 330], ['5.30', 330], ['530', 330], ['0530', 330],
    ['76:30', 4590], ['7630', 4590], ['102:15', 6135], ['10215', 6135], ['5', 300], ['72', 4320], [' 5:30 ', 330], ['0:00', 0], ['0', 0],
    ['', null], [null, null], [undefined, null], ['590', null], ['5.5', null], ['5:3', null], ['5:300', null], ['-5:30', null], ['5,30', null], ['5h30', null], ['abc', null], ['.', null]]);
});

test('clock: a time of day', () => {
  each('clock', [['0300', 180], ['300', 180], ['3:00', 180], ['03.00', 180], ['2359', 1439], ['0000', 0], ['2400', null], ['9999', null], ['2460', null], ['3', null], ['12', null], ['1:5', null], ['', null], ['99:00', null]]);
});

test('minutes: a taxi time', () => {
  each('minutes', [['20', 20], ['5', 5], ['120', 120], ['0:20', 20], ['.20', 20], ['1:10', 70], ['0110', 70], ['1:75', null], ['x', null], ['', null]]);
});

test('no second reader for typed times', () => {
  for (const gone of ['function parseFlexTime', 'function hhmm4ToDecimal', 'function parseSettingTime', 'function hhmmToDec']) assert.ok(!html.includes(gone), gone);
});
