'use strict';

// Runs the real FAR 117 page code out of index.html with a stand-in page (no browser): the tests fill in a
// saved state, press the page's own buttons and read what it shows.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// PB_HTML=<file>: the same tests on another version
const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');

// a top-level `… (function …() { … })();` block, from its first line to the `})();` at the start of a line
function block(startText) {
  const a = html.indexOf(startText);
  if (a < 0) throw new Error(startText + ' not found in index.html');
  return html.slice(a, html.indexOf('\n})();', a) + 6);
}
const readTime = html.slice(html.indexOf('/* PB.readTime: start */'), html.indexOf('/* PB.readTime: end */'));
const engineSource = readTime + block('PB.legacy.far117 = (function');
const zonesSource = block(html.slice(html.lastIndexOf('\n(function', html.indexOf('window.APTTZ={')) + 1, html.indexOf('window.APTTZ={')));
const pageSource = block('(function registerFar117() {');
const restSource = block('(function register168() {');

function fakeElement() {
  let kids = {}, inner = '';
  const listeners = {};
  return {
    // new content: the elements that were in it are gone, as in a browser
    get innerHTML() { return inner; }, set innerHTML(v) { inner = v; kids = {}; },
    value: '', style: {}, checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    fire(type) { (listeners[type] || []).forEach((fn) => fn({ target: this })); },
    // a press on one of the choices of a segmented control
    choose(v) { (listeners.click || []).forEach((fn) => fn({ target: { closest: () => ({ setAttribute() {}, getAttribute: () => v }) } })); },
    querySelector(sel) { return kids[sel] || (kids[sel] = fakeElement()); },
    querySelectorAll: () => [],
    getAttribute: () => null, setAttribute() {}, removeAttribute() {}, appendChild() {},
  };
}

// Opens the page with this saved state. nowUtc: the clock, for the countdown. store: other saved values (the tab, 30 / 168).
function openPage(state, nowUtc, store) {
  const ticks = [], logs = [], errors = [], modals = [], saved = {}, onPage = {};
  const RealDate = Date;
  const now = nowUtc || '2026-12-24T18:00:00Z';
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(now); }
  }
  let registered = null;
  const sb = {
    console, Intl, Date: FixedDate,
    setInterval: (fn) => { ticks.push(fn); return 1; }, clearInterval() {}, setTimeout() {},
    document: { getElementById: (id) => onPage[id] || (onPage[id] = fakeElement()), querySelector: () => null, addEventListener() {}, createElement: fakeElement, body: fakeElement() },
    PB: {
      legacy: {},
      log: { info: (m, d) => logs.push({ m, d }), warn() {}, error: (m, d) => errors.push({ m, d }) },
      storage: { get: (k, dflt) => (k === 'far117.state' && state ? JSON.parse(JSON.stringify(state)) : store && k in store ? JSON.parse(JSON.stringify(store[k])) : dflt), set(k, v) { saved[k] = JSON.parse(JSON.stringify(v)); } },
      toast() {},
      modules: { register: (m) => { registered = m; } },
      ui: { modal: (o) => modals.push(o), confirm: () => true, ask: (o) => o.onYes() },
      renderIcons() {},
      escapeHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    },
  };
  sb.window = sb;
  sb.toast = () => {};
  vm.createContext(sb);
  vm.runInContext(engineSource, sb);
  vm.runInContext(zonesSource, sb);
  vm.runInContext(pageSource, sb);
  vm.runInContext(restSource, sb);
  registered.init();
  const root = onPage['pb-module-root'] = fakeElement();
  registered.render(root);
  const el = (id) => root.querySelector('#' + id);
  const last = (text) => { const l = logs.filter((x) => x.m.includes(text)).pop(); return l && l.d; };
  return {
    el, errors, modals, stored: saved, window: sb,
    calc() { el('f117-calc').fire('click'); return last('FDP/FT calculated'); },
    latt() { el('f117-latt-calc').fire('click'); return last('LATT calculated'); },
    openTable() { el('f117-results').querySelector('#f117-view-table').fire('click'); return modals[modals.length - 1]; },
    results: () => el('f117-results').innerHTML,
    lattCard: () => el('f117-latt-results').innerHTML,
    // Paste Text with this text; the questions for unknown airports are then in ask()
    paste(t) { onPage['f117-paste-input'] = { value: t }; sb.pbProcessFar117PastedText(); return last('FDP/FT calculated'); },
    ask: () => { const mo = onPage['pb-apt-tz-mo']; return mo && mo.innerHTML; },
    answer(t) { const mo = onPage['pb-apt-tz-mo']; mo.querySelector('#pb-apt-tz-input').value = t; mo.querySelector('#pb-apt-tz-ok').onclick(); },
    askError: () => onPage['pb-apt-tz-mo'].querySelector('#pb-apt-tz-err').textContent,
    skip() { onPage['pb-apt-tz-mo'].querySelector('#pb-apt-tz-skip').onclick(); },
    // the legs as the page has them now (switching a leg to deadhead and back saves the state)
    legs() { sb._f117ToggleDH(0); sb._f117ToggleDH(0); return saved['far117.state'].legs; },
    saved: () => saved['far117.state'],
    whole: () => root.innerHTML,
    tick: () => ticks[ticks.length - 1](),              // the countdown's 30 seconds are over
    countdown: () => el('f117-countdown').innerHTML,
  };
}

// The airport time zones alone, with this Intl (another browser's data).
function zones(intl) {
  const sb = { PB: { legacy: {} }, console, Intl: intl || Intl, Date };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(engineSource, sb);
  vm.runInContext(zonesSource, sb);
  return { get: sb.APTTZ.get, known: sb.APTTZ.known, momentsOf: sb.APTTZ.momentsOf, offsetAt: sb.APTTZ.offsetAt, airports: sb.PB.legacy.far117.AIRPORT_TZ };
}

// The engine alone (tables and lookups).
function engine() {
  const sb = { PB: { legacy: {} }, console, Intl };
  sb.window = sb;
  vm.runInNewContext(engineSource, sb);
  return sb.PB.legacy.far117;
}

const text = (h) => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

module.exports = { openPage, engine, zones, text, html, pageSource, restSource };
