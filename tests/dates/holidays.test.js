'use strict';

// The holidays PairBoard names: the eleven federal ones and two eves; seven have holiday pay.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const { name, pays } = new Function(src.slice(src.indexOf('function getUSHoliday('), src.indexOf('var DELTA_BID_SCHEDULE')) + '\nreturn { name: getUSHoliday, pays: holidayPays };')();

test('all of 2026, and which ones pay', () => {
  const got = [];
  for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
    const n = name(2026, d.getMonth(), d.getDate());
    if (n) got.push((d.getMonth() + 1) + '/' + d.getDate() + ' ' + n + (pays(n) ? ' $' : ''));
  }
  assert.deepStrictEqual(got, ["1/1 New Year's $", '1/19 MLK Day', "2/16 Presidents' Day", '5/25 Memorial Day $', '6/19 Juneteenth', '7/4 July 4th $', '9/7 Labor Day', '10/12 Columbus Day', '11/11 Veterans Day', '11/26 Thanksgiving $',
    '12/24 Christmas Eve $', '12/25 Christmas $', "12/31 New Year's Eve $"]);
});
