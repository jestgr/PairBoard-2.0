'use strict';

// The S E H C labels on a trip card: the package prints hours.minutes (.42SIT is 0:42), and old saved trips say 0.42.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, grab } = require('../rotation/rotation_page.js');

const c = {};
vm.runInNewContext(grab('payHM'), c);

test('SIT .42, .05, 1.07, 2.11 as stored read as hours:minutes', () => {
  assert.deepStrictEqual(['.42', '.05', '1.07', '2.11', '10.00'].map((t) => c.payHM(parseFloat(t))), ['0:42', '0:05', '1:07', '2:11', '10:00']);
});

test('all four labels use it, and none at 0', () => {
  for (const f of ['sitPay', 'edpPay', 'holPay', 'carvePay']) {
    const line = html.split('\n').filter((l) => l.includes('if (p.' + f) && l.includes('badges.push'));
    assert.strictEqual(line.length, 1, f);
    const badges = [];
    const run = (v) => vm.runInNewContext(line[0], { p: { [f]: v }, badges, pBS: '', payHM: c.payHM });
    run(0);
    assert.strictEqual(badges.length, 0);
    run(0.42);
    assert.match(badges[0], /data-tip="[A-Za-z ]+pay: 0:42"/);
  }
});
