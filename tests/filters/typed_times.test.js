'use strict';

// The filter windows: a time that can't be read is refused. It was left out of the filter without a word.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html, readTimeSource } = require('../reserve/reserve_page.js');

const grab = (name) => { const a = html.indexOf('  window.' + name + ' = function'); return html.slice(a, html.indexOf('\n  };', a) + 5); };

function add(fn, arg, values, op) {
  const out = { filter: null, said: [] };
  const box = { PB: { pairings: {} }, toast: (t) => out.said.push(t), commit: (f) => { out.filter = JSON.parse(JSON.stringify(f)); }, modeVal: (id) => (id === 'fb-op' ? op : 'avoid'),
    document: { getElementById: (id) => ({ value: values[id] || '' }) } };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readTimeSource + '\n' + html.match(/^function fbParseTimeInput.*$/m)[0] + '\nPB.pairings.fbParseTimeInput = fbParseTimeInput;\n' + grab('pbCommitTime') + grab('pbCommitComm'), box);
  box[fn](arg);
  return out;
}

test('Commutable: both times count, or nothing is added', () => {
  assert.deepStrictEqual(add('pbCommitComm', null, { 'fb-ci': '10.00', 'fb-co': '2000' }).filter.params, { checkInAfter: 600, checkOutBefore: 1200, checkOutEarliest: 120 });
  assert.deepStrictEqual(add('pbCommitComm', null, { 'fb-ci': '1000' }).filter.params, { checkInAfter: 600 });
  for (const v of [{ 'fb-ci': '1000', 'fb-co': '20:75' }, { 'fb-ci': '9999', 'fb-co': '2000' }]) {
    const r = add('pbCommitComm', null, v);
    assert.strictEqual(r.filter, null);
    assert.match(r.said[0], /hours:minutes/);
  }
});

test('Check-in between: an end time that can\'t be read is not the start time', () => {
  assert.deepStrictEqual(add('pbCommitTime', 'ci', { 'fb-t1': '0600', 'fb-t2': '0000' }, 'range').filter.params, { op: 'range', from: 360, to: 0 });
  for (const t2 of ['', '9999']) assert.strictEqual(add('pbCommitTime', 'ci', { 'fb-t1': '0600', 'fb-t2': t2 }, 'range').filter, null);
});
