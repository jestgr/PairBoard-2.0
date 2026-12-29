'use strict';

// Notes on trips: kept on the device, per package, never as HTML.

const test = require('node:test');
const assert = require('node:assert');
const { load, trip } = require('./card_page.js');

const PACK = { baseCityCode: 'BAS', aircraftCode: '73N', seat: 'CA', year: 2026 };
function app(disk, pack, refuse) {
  const state = Object.assign({}, PACK, pack), made = [];
  const c = load({
    appState: state,
    bidPeriodRange: () => ({ start: new Date(state.year, 11, 1), end: new Date(state.year, 11, 30) }),
    document: { createElement: () => { const el = {}; made.push(el); return el; } },
    PB: { settings: { get: (k, d) => d, schema: {} }, storage: {
      get: (k, d) => (k in disk ? JSON.parse(disk[k]) : d), remove(k) { delete disk[k]; },
      set(k, v) { if (refuse) return false; disk[k] = JSON.stringify(v); return true; } } },
  });
  return Object.assign(c, { state, made });
}

test('a note is trimmed, kept over a reload, and gone when emptied', () => {
  const disk = {}, a = app(disk);
  assert.strictEqual(a.tripNote('9001'), '');
  assert.ok(a.setTripNote('9001', '  good hotel \n'));
  assert.deepStrictEqual(disk, { 'notes.BAS|73N|2026-12|CA': '{"9001":"good hotel"}' });
  assert.strictEqual(app(disk).tripNote('9001'), 'good hotel');
  assert.ok(a.setTripNote('9001', '   '));
  assert.deepStrictEqual(disk, {});
});

test('another base, aircraft, seat or year has its own notes; back again, they are there', () => {
  const disk = {}, a = app(disk);
  a.setTripNote('9001', 'mine');
  for (const other of [{ baseCityCode: 'XXA' }, { aircraftCode: '320' }, { seat: 'FO' }, { year: 2027 }]) assert.strictEqual(app(disk, other).tripNote('9001'), '');
  a.state.seat = 'FO';
  assert.strictEqual(a.tripNote('9001'), '');
  a.state.seat = 'CA';
  assert.strictEqual(a.tripNote('9001'), 'mine');
});

test('a note written in another tab isn\'t lost', () => {
  const disk = {}, a = app(disk), b = app(disk);
  a.tripNote('1'); b.tripNote('1');
  a.setTripNote('1', 'one'); b.setTripNote('2', 'two');
  assert.deepStrictEqual([app(disk).tripNote('1'), app(disk).tripNote('2')], ['one', 'two']);
});

test('storage refused: said, and nothing pretended; damaged storage: no notes, no error', () => {
  const a = app({}, {}, true);
  assert.strictEqual(a.setTripNote('9001', 'x'), false);
  assert.strictEqual(a.tripNote('9001'), '');
  for (const bad of ['[1]', '"x"', '7', '{"9001":{"a":1}}']) assert.strictEqual(app({ 'notes.BAS|73N|2026-12|CA': bad }).tripNote('9001'), '', bad);
  assert.strictEqual(a.tripNote('constructor'), '');
});

test('on the card as text, never as HTML', () => {
  const a = app({}), kids = [];
  a.setTripNote('9001', '<img src=x onerror=alert(1)>');
  a.addNote({ appendChild: (e) => kids.push(e) }, trip());
  assert.strictEqual(kids[0].textContent, '✎ <img src=x onerror=alert(1)>');
  assert.strictEqual(kids[0].innerHTML, undefined);
});
