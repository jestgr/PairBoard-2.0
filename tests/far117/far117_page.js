'use strict';

// Runs the real FAR 117 page code out of index.html with a stand-in page (no browser): the tests fill in a
// saved state, press the page's own buttons and read what it shows.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');

// a top-level `… (function …() { … })();` block, from its first line to the `})();` at the start of a line
function block(startText) {
  const a = html.indexOf(startText);
  if (a < 0) throw new Error(startText + ' not found in index.html');
  return html.slice(a, html.indexOf('\n})();', a) + 6);
}
const engineSource = block('PB.legacy.far117 = (function');
const zonesSource = block(html.slice(html.lastIndexOf('\n(function', html.indexOf('window.APTTZ={')) + 1, html.indexOf('window.APTTZ={')));
const pageSource = block('(function registerFar117() {');

function fakeElement() {
  const kids = {}, listeners = {};
  return {
    innerHTML: '', value: '', style: {}, checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    fire(type) { (listeners[type] || []).forEach((fn) => fn({ target: this })); },
    querySelector(sel) { return kids[sel] || (kids[sel] = fakeElement()); },
    querySelectorAll: () => [],
    getAttribute: () => null, setAttribute() {}, appendChild() {},
  };
}

// Opens the page with this saved state. nowUtc: the clock, for the countdown.
function openPage(state, nowUtc) {
  const logs = [], errors = [], modals = [];
  const RealDate = Date;
  const now = nowUtc || '2026-12-24T18:00:00Z';
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(now); }
  }
  let registered = null;
  const sb = {
    console, Intl, Date: FixedDate,
    setInterval: () => 1, clearInterval() {}, setTimeout() {},
    document: { getElementById: () => fakeElement(), querySelector: () => null, addEventListener() {}, createElement: fakeElement, body: fakeElement() },
    PB: {
      legacy: {},
      log: { info: (m, d) => logs.push({ m, d }), warn() {}, error: (m, d) => errors.push({ m, d }) },
      storage: { get: (k, dflt) => (k === 'far117.state' && state ? JSON.parse(JSON.stringify(state)) : dflt), set() {} },
      modules: { register: (m) => { registered = m; } },
      ui: { modal: (o) => modals.push(o), confirm: () => true },
      renderIcons() {},
      escapeHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    },
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(engineSource, sb);
  vm.runInContext(zonesSource, sb);
  vm.runInContext(pageSource, sb);
  registered.init();
  const root = fakeElement();
  registered.render(root);
  const el = (id) => root.querySelector('#' + id);
  const last = (text) => { const l = logs.filter((x) => x.m.includes(text)).pop(); return l && l.d; };
  return {
    el, errors, modals,
    calc() { el('f117-calc').fire('click'); return last('FDP/FT calculated'); },
    latt() { el('f117-latt-calc').fire('click'); return last('LATT calculated'); },
    openTable() { el('f117-results').querySelector('#f117-view-table').fire('click'); return modals[modals.length - 1]; },
    results: () => el('f117-results').innerHTML,
    lattCard: () => el('f117-latt-results').innerHTML,
    countdown: () => el('f117-countdown').innerHTML,
  };
}

// The engine alone (tables and lookups).
function engine() {
  const sb = { PB: { legacy: {} }, console, Intl };
  sb.window = sb;
  vm.runInNewContext(engineSource, sb);
  return sb.PB.legacy.far117;
}

const text = (h) => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

module.exports = { openPage, engine, text };
