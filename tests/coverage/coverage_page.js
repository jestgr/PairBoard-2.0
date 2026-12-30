'use strict';

// The Res Coverage module out of index.html in a Node sandbox, with today set. PB_HTML = another index.html.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const schedule = html.slice(html.indexOf('var DELTA_BID_SCHEDULE = {'), html.indexOf('function deriveBidPeriodFromMonth'));
// the table lives inside the Pairings script's own closure: the module sees only what that hands out
const exported = html.match(/^window\._pbBidPeriods\s*=[^\n]*/m)[0];
const at = html.indexOf('Reserve requirements analyzer & trip trade validator');
const from = html.indexOf('(function() {\n  "use strict";', at);
const code = html.slice(from, html.indexOf('\n})();', from) + 6);

const CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// disk = what is saved on the device; today = [year, month 1-12, day]. A new app() on the same disk is a restart.
function app(today, disk = {}) {
  const now = { t: new Date(today[0], today[1] - 1, today[2], 12) };
  const said = [], asked = [], answers = { confirm: true, prompt: [] };
  let mod;
  class Today extends Date {
    constructor(...a) { if (a.length) super(...a); else super(now.t.getTime()); }
  }
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const box = {
    Date: Today, window: {},
    document: { getElementById: () => null, addEventListener() {} },
    toast: (t) => said.push(t),
    confirm: (t) => { asked.push(t); return answers.confirm; },
    prompt: (t, def) => { asked.push([t, def]); return answers.prompt.length ? answers.prompt.shift() : def; },
    PB: {
      storage: { get: (k, d) => (k in disk ? JSON.parse(disk[k]) : d), set: (k, v) => { disk[k] = JSON.stringify(v); } },
      modules: { register: (m) => { mod = m; } },
      renderIcons() {},
    },
  };
  vm.createContext(box);
  vm.runInContext('(function() {' + schedule + exported + '\n})();\n' + code, box, { filename: 'index.html#coverage' });
  mod.init();
  const rc = box.PB.resCoverage;
  const draw = () => mod.render(root);
  draw();
  return {
    rc, disk, said, asked, answers, draw,
    html: () => root.innerHTML,
    day: (y, m, d) => { now.t = new Date(y, m - 1, d, 12); },
    paste(text, target) {
      box.document.getElementById = (id) => (id !== 'rc-paste-modal' ? null : {
        style: {},
        querySelector: (s) => ({ value: s === '#rc-paste-text' ? text : (target || 'auto') }),
      });
      rc.applyPasteText();
      box.document.getElementById = () => null;
    },
    months: () => [rc.getState().months.current, rc.getState().months.next].map((m) => m.monthCode + ':' + m.days.length),
    dates: (k) => Array.from(rc.getState().months[k].days, (d) => d.date),
    marks: () => Object.keys(rc.getState().trades).sort(),
  };
}

module.exports = { app, CODES };
