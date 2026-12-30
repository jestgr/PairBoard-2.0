'use strict';

// The Rotation page itself, on a stand-in for the few DOM calls it makes: correct the original's text, Clear, Read.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { html } = require('./rotation_page.js');

const from = html.lastIndexOf('\n(function', html.indexOf("  var S = { flown: null, orig: null, found: null"));
const code = html.slice(from, html.indexOf('\n})();', from) + 6);

function page() {
  let mod;
  const els = {};
  const el = () => ({ value: '', style: {}, dataset: {}, disabled: false, innerHTML: '', click() {}, scrollIntoView() {} });
  // an element exists while the drawn page names its id
  const body = Object.assign(el(), {
    querySelector(s) {
      if (s[0] !== '#' || !body.innerHTML.includes('id="' + s.slice(1) + '"')) return null;
      return els[s] || (els[s] = el());
    },
  });
  const root = Object.assign(el(), { querySelector: (s) => (s === '#rot-body' ? body : body.querySelector(s)) });
  const rotation = () => ({ number: '0123', start: '2027-01-04', ocr: true, checked: false, complete: false, text: 'as read',
    days: [{ date: '2027-01-04', report: 600, legs: [] }], checks: [], notes: [], unknown: [], repairs: [], dateRead: [], outside: 0,
    totals: { regular: {}, trip: {} }, tafb: {} });
  const RC = { read: () => ({ rotations: [rotation()] }), setStart() {}, fromText: (r) => r, find: () => ({ matches: [], otherDates: [], searched: [] }),
    dayName: String, hhmm: String, hm: String, legText: String };
  const c = { URL: { revokeObjectURL() {} }, toast() {}, console,
    PB: { rotationCheck: RC, modules: { register: (m) => { mod = m; } }, escapeHtml: String, log: { error() {}, warn() {} },
      rotationView: { html: () => '', model: () => ({}), wire() {} }, pairings: { allPackages: () => Promise.resolve({ packages: [] }) } } };
  c.window = c;
  vm.runInNewContext(code, c);
  mod.render(root);
  const q = (s) => body.querySelector('#rot-' + s);
  const read = (side, text) => { q(side + '-paste').value = text; q(side + '-read').onclick(); };
  const press = (dataset, id) => body.onclick({ target: { closest: () => ({ dataset, id: id || '' }) } });
  return { q, read, press, html: () => body.innerHTML };
}

// flown read, searched (nothing kept, a 0 number: straight to the original), original read from a screenshot
async function withOriginal() {
  const p = page();
  p.read('flown', 'flown');
  p.q('flown-go').onclick();
  await new Promise((done) => setImmediate(done));
  p.read('orig', 'original');
  p.press({ correct: 'orig' });
  assert.match(p.html(), /Correct what differs/);
  return p;
}

test('correct the original, Clear, Read: no crash, and it is a plain paste again', async () => {
  const p = await withOriginal();
  p.q('orig-clear').onclick();
  assert.doesNotMatch(p.html(), /Correct what differs/);
  p.read('orig', 'pasted');
  assert.ok(p.q('orig-number'));
});

test('correct the original, change the flown number, search again, Read: no crash', async () => {
  const p = await withOriginal();
  p.q('flown-number').oninput.call({ value: '0456' });
  p.q('flown-go').onclick();
  await new Promise((done) => setImmediate(done));
  p.read('orig', 'as read, corrected');
  assert.ok(p.q('orig-number'));
});
