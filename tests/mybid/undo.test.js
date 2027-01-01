'use strict';

// Undo in My Bid: every change by name, one step back at a time, kept with the package.

const test = require('node:test');
const assert = require('node:assert');
const { html, between } = require('./mybid_page.js');

const PB = {};
new Function('PB', '// ' + between('// UNDO IN MY BID (PB.bidHistory)', '// FILTER BUILDER — Avoid/Award mode filters'))(PB);

function page(store, of) {
  const s = { bid: 'start', trips: {}, of: of || 'NYC Dec' };
  s.past = PB.bidHistory({ of: () => s.of, bid: () => s.bid, setBid: (t) => { s.bid = t; }, setTrip: (c) => { s.trips[c.number] = c.date ? c.out : c.was; if (c.date) s.past.trip({ text: 'again', number: c.number, date: c.date, out: !c.out }); },
    read: () => (store.x ? JSON.parse(store.x) : null), write: (x) => { store.x = JSON.stringify(x); } });
  s.set = (text, bid) => s.past.change(text, () => { s.bid = bid; });
  return s;
}

test('back to the start gives the same bid, each step with its name', () => {
  const s = page({}), names = [];
  for (let i = 1; i <= 12; i++) s.set('step ' + i, 'bid ' + i);
  while (s.past.count()) names.push(s.past.undo().text + ' → ' + s.bid);
  assert.strictEqual(names.length, 12);
  assert.strictEqual(names[0], 'step 12 → bid 11');
  assert.strictEqual(names[11], 'step 1 → start');
  assert.strictEqual(s.past.undo(), null);
});

test('a reload keeps the steps; another package has its own', () => {
  const store = {}, s = page(store);
  s.set('added a line', 'one');
  const again = page(store); again.bid = 'one';
  assert.strictEqual(again.past.last().text, 'added a line');
  again.past.undo();
  assert.strictEqual(again.bid, 'start');
  s.set('added a line', 'two');
  assert.strictEqual(page(store, 'NYC Jan').past.last(), null);
});

test('a change that changes nothing is no step', () => {
  const s = page({});
  s.set('nothing', 'start');
  assert.strictEqual(s.past.count(), 0);
});

test('stars and avoided trips are steps between the lines; ☆ tapped twice is one', () => {
  const s = page({}), was = { tier: 0, avoid: false };
  s.set('added a line', 'one');
  s.past.trip({ text: 'starred #7', number: '7', was, at: 1000 });
  s.past.trip({ text: 'starred #7', number: '7', was: { tier: 1, avoid: false }, at: 1400 });
  s.past.trip({ text: 'avoided #8', number: '8', was, at: 1500 });
  assert.strictEqual(s.past.count(), 3);
  s.past.undo(); s.past.undo();
  assert.deepStrictEqual([s.trips, s.bid], [{ 7: was, 8: was }, 'one']);
});

test('taking back a crossed-out date is no new step', () => {
  const s = page({});
  s.past.trip({ text: 'crossed out Dec 5 of #7', number: '7', date: '2026-12-05', out: false });
  s.past.undo();
  assert.deepStrictEqual([s.trips[7], s.past.count()], [false, 0]);
});

test('a line that came in from Pairings can be taken back too', () => {
  const s = page({});
  s.past.look(); s.bid = 'from pairings';
  assert.strictEqual(s.past.last().text, 'a change made in Pairings');
  s.past.undo();
  assert.strictEqual(s.bid, 'start');
});

test('each step brings back the list it was made on; a v2.0.39 history gets no step of its own', () => {
  const store = { x: JSON.stringify({ of: 'NYC Dec', seen: 'written the old way', steps: [{ text: 'added a line', bid: 'zero' }] }) }, shown = [];
  let list = 'std', bid = 'start';
  const past = PB.bidHistory({ of: () => 'NYC Dec', bid: () => bid, on: () => list, setBid: (t, on) => { bid = t; shown.push(on); }, setTrip() {}, read: () => JSON.parse(store.x), write: (x) => { store.x = JSON.stringify(x); } });
  assert.strictEqual(past.count(), 1); past.look();
  assert.strictEqual(past.count(), 1);
  past.change('copied', () => { bid = 'one'; }); list = 'cur'; past.change('moved', () => { bid = 'two'; });
  while (past.count()) past.undo();
  assert.deepStrictEqual([shown, bid], [['cur', 'std', undefined], 'zero']);
});

test('a question answered after the change belongs to it', () => {
  const s = page({});
  s.set('added a condition', 'one'); s.set('added a line', 'two'); s.past.join('added both');
  assert.strictEqual(s.past.count(), 1);
  assert.strictEqual(s.past.undo().text, 'added both');
  assert.strictEqual(s.bid, 'start');
});

test('every place that changes the bid goes through it', () => {
  const page = html.slice(html.indexOf('// FILTER BUILDER — Avoid/Award mode filters'));
  for (const name of ['pbMoveFilter', 'pbRemoveFilter', 'pbClearFilters', 'pbImportFilters', 'pbLineMode', 'pbSplitLine', 'pbLineAbove', 'pbCopyLine', 'pbCopyAll', 'pbStartOver']) {
    const at = page.indexOf('window.' + name + ' = ');
    assert.ok(at > 0 && /(changeBid|past\.change)\(/.test(page.slice(at, at + 900)), name);
  }
});
