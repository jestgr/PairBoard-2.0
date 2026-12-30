'use strict';

// Runs the real Reserve module out of index.html with a stand-in page (no browser): the inputs are the ones in the
// HTML it writes, with their values; type() fills one in as a pilot does, leaving the field after it.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const between = (a, b) => { const i = html.indexOf(a); return i < 0 ? '' : html.slice(i, html.indexOf(b, i)); };
const readTimeSource = between('/* PB.readTime: start */', '/* PB.readTime: end */');
function moduleSource() {
  const start = html.indexOf('// RESERVE MODULE — 4 tabs'), end = html.indexOf('// PDF / BID PACKAGE VIEWER MODULE');
  return html.slice(html.indexOf('(function() {', start), html.lastIndexOf('})();', end) + 5);
}
const text = (h) => h.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function element(tag) {
  let inner = '', kids = {};
  const on = {}, attrs = {};
  const el = {
    tag, value: '', checked: false, style: {}, title: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    get innerHTML() { return inner; },
    set innerHTML(v) {
      inner = v; kids = {};
      for (const m of v.matchAll(/<(input|select|div|button|span|h3)\b([^>]*)>/g)) {
        const id = (m[2].match(/\bid="([^"]+)"/) || [])[1];
        if (!id) continue;
        const k = kids[id] = element(m[1]);
        k.id = id;
        k.value = (m[2].match(/\bvalue="([^"]*)"/) || [, ''])[1];
        k.checked = /\bchecked\b/.test(m[2]);
        if (m[1] === 'select') k.value = (v.slice(m.index).split('</select>')[0].match(/value="([^"]*)" selected/) || [, 'No'])[1];
      }
    },
    set textContent(v) { inner = String(v); }, get textContent() { return text(inner); },
    querySelector(s) { const id = (s.match(/^#([\w-]+)$/) || s.match(/^\[id="([^"]+)"\]$/) || [])[1]; return find(el, id); },
    querySelectorAll(s) { return all(el).filter((k) => (s === 'input' ? k.tag === 'input' : s.startsWith('input[id^=') ? k.id.startsWith(s.slice(11, -2)) : false)); },
    addEventListener(t, fn) { (on[t] = on[t] || []).push(fn); },
    fire(t) { (on[t] || []).forEach((fn) => fn({ target: el })); },
    setAttribute(k, v) { attrs[k] = String(v); }, removeAttribute(k) { delete attrs[k]; }, getAttribute: (k) => (k in attrs ? attrs[k] : null),
    kids: () => kids,
  };
  return el;
}
function all(el) { return Object.values(el.kids()).flatMap((k) => [k, ...all(k)]); }
function find(el, id) { return all(el).find((k) => k.id === id) || null; }

function open(appState) {
  let mod;
  const root = element('div'), stored = {};
  const box = {
    console, Date, setTimeout() {}, clearTimeout() {},
    document: { getElementById: (id) => find(root, id), querySelector: () => null },
    PB: { modules: { register: (m) => { mod = m; } }, storage: { get: (k, d) => (k in stored ? stored[k] : d), set: (k, v) => { stored[k] = v; } }, renderIcons() {}, escapeHtml: String },
    _appStateRef: appState || {},
  };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(readTimeSource, box);
  vm.runInContext(moduleSource(), box, { filename: 'index.html#reserve' });
  mod.render(root);
  const el = (id) => find(root, id);
  return {
    reserve: box.PB.reserve, state: box._appStateRef, el,
    tab(v) { el('res-tabs').onclick({ target: { closest: () => ({ setAttribute() {}, getAttribute: () => v }) } }); },
    type(id, v) { const e = el(id); e.value = v; e.fire('input'); e.fire('blur'); },
    shown: (id) => text((el(id) || { innerHTML: '' }).innerHTML),
    marked: () => all(root).filter((k) => k.getAttribute('aria-invalid') === 'true').map((k) => k.id),
  };
}

module.exports = { open, text, html, readTimeSource };
