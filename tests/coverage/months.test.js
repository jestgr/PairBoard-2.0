'use strict';

// Res Coverage: which month stands where. The module out of index.html in a Node sandbox, with today set.
// PB_HTML = another index.html to run it on.

const test = require('node:test');
const assert = require('node:assert');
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

const rows = (...dates) => dates.map((d) => d + ' 9 7').join('\n');

test('an empty screen shows this bid month and the next, every month of the year', () => {
  for (let m = 1; m <= 12; m++) {
    assert.deepStrictEqual(app([2027, m, 15]).months(), [CODES[m - 1] + ':0', CODES[m % 12] + ':0'], 'month ' + m);
  }
});

test('the bid periods decide, not the calendar month', () => {
  const on = (...d) => app(d).months().join(' ');
  assert.strictEqual(on(2026, 12, 31), 'DEC:0 JAN:0');
  assert.strictEqual(on(2027, 1, 1), 'JAN:0 FEB:0');
  assert.strictEqual(on(2027, 1, 31), 'FEB:0 MAR:0');
  assert.strictEqual(on(2027, 3, 1), 'FEB:0 MAR:0');
  assert.strictEqual(on(2027, 3, 2), 'MAR:0 APR:0');
  assert.strictEqual(on(2028, 2, 29), 'FEB:0 MAR:0');
  assert.strictEqual(on(2028, 3, 1), 'FEB:0 MAR:0');
});

test('DEC then JAN, or JAN then DEC: each in its place', () => {
  for (const order of [['01DEC', '01JAN'], ['01JAN', '01DEC']]) {
    const a = app([2026, 12, 29]);
    order.forEach((d) => a.paste(rows(d)));
    assert.deepStrictEqual(a.months(), ['DEC:1', 'JAN:1']);
  }
});

test('31DEC is December\'s last day; 01JAN starts January', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('31DEC'));
  assert.deepStrictEqual(a.months(), ['DEC:1', 'JAN:0']);
  a.paste(rows('02JAN', '01JAN'));
  assert.deepStrictEqual(a.months(), ['DEC:1', 'JAN:2']);
  assert.deepStrictEqual(a.dates('next'), ['01JAN', '02JAN']);
});

test('the chosen month is overruled by the month that was read', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('01JAN'), 'current');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:1']);
});

test('another month asks first and changes nothing until answered', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('01DEC'));
  a.paste(rows('05MAR', '06MAR'));
  assert.deepStrictEqual(a.months(), ['DEC:1', 'JAN:0']);
  assert.match(a.html(), /id="rc-ask-modal"/);
  assert.match(a.html(), /This is MAR/);
  assert.match(a.html(), /Current Month · replaces DEC/);
  a.rc.answerImport(null);
  assert.deepStrictEqual(a.months(), ['DEC:1', 'JAN:0']);
  assert.doesNotMatch(a.html(), /rc-ask-modal/);
  a.paste(rows('05MAR', '06MAR'));
  a.rc.answerImport('next');
  assert.deepStrictEqual(a.months(), ['DEC:1', 'MAR:2']);
  assert.deepStrictEqual(app([2026, 12, 29], a.disk).months(), ['DEC:1', 'MAR:2'], 'after a restart');
});

test('a month that was not read is asked for, never guessed', () => {
  // The reader takes only rows with a month, so it gives this to nobody today; the importer still must not guess.
  const unread = () => ({ month: null, days: [{ date: '01', dayNum: 1, reqd: 9, avail: 7, margin: -2 }] });
  const a = app([2026, 12, 29]);
  a.rc.placeImport(unread(), 'auto');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:0']);
  assert.match(a.html(), /data-ask="current"[^>]*>DEC<\/button>.*data-ask="next"[^>]*>JAN<\/button>/);
  a.rc.answerImport('next');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:1']);
  assert.deepStrictEqual(a.dates('next'), ['01JAN']);
  const b = app([2026, 12, 29]);
  b.rc.placeImport(unread(), 'current');           // the pilot chose the month before importing
  assert.deepStrictEqual(b.months(), ['DEC:1', 'JAN:0']);
});

test('a finished month stays 3 days, reachable, while the present one is current; then it goes and is named', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('01DEC', '31DEC'));
  a.paste(rows('01JAN'));
  a.rc.setTradeAction('01DEC', 'drop');
  a.rc.setTradeAction('01JAN', 'pick');
  const dec = JSON.stringify(a.rc.getState().months.current.days);
  for (const d of [30, 31]) assert.deepStrictEqual(app([2026, 12, d], { ...a.disk }).months(), ['DEC:2', 'JAN:1'], 'Dec ' + d);
  for (const d of [1, 3]) {
    const b = app([2027, 1, d], { ...a.disk });
    assert.deepStrictEqual(b.months(), ['JAN:1', 'FEB:0'], 'Jan ' + d);
    assert.strictEqual(JSON.stringify(b.rc.getState().months.previous.days), dec);
    assert.deepStrictEqual(b.marks(), ['01DEC', '01JAN']);
    assert.match(b.html(), /data-tab="previous"[^>]*>DEC</);
    assert.match(b.html(), /Last Month \(DEC\)/);
    assert.doesNotMatch(b.html(), /is over/);
  }
  const c = app([2027, 1, 4], { ...a.disk });
  assert.deepStrictEqual(c.months(), ['JAN:1', 'FEB:0']);
  assert.strictEqual(c.rc.getState().months.previous.days.length, 0);
  assert.deepStrictEqual(c.marks(), ['01JAN']);
  assert.match(c.html(), /DEC is over: its numbers were removed\./);
  assert.doesNotMatch(c.html(), /data-tab="previous"/);
  c.rc.dismissGone();
  assert.doesNotMatch(app([2027, 1, 5], c.disk).html(), /is over/);
});

test('in those days the finished month can still be imported, corrected and reset', () => {
  const a = app([2027, 1, 2]);
  a.paste(rows('30DEC', '31DEC'));
  assert.deepStrictEqual(a.months(), ['JAN:0', 'FEB:0']);
  assert.strictEqual(a.rc.getState().months.previous.days.length, 2);
  assert.doesNotMatch(a.html(), /rc-ask-modal/);
  a.rc.updateDayValue('previous', '31DEC', 'reqd', '4');
  assert.strictEqual(a.rc.getState().months.previous.days[1].reqd, 4);
  a.rc.resetMonth('previous');
  assert.doesNotMatch(a.html(), /data-tab="previous"/);
});

test('left open over the removal, a tap does not act on the old screen', () => {
  const a = app([2027, 1, 3]);
  a.paste(rows('01DEC'));
  a.paste(rows('01JAN'));
  a.day(2027, 1, 4);
  a.rc.resetMonth('current');          // drawn before DEC went; JAN must survive
  assert.deepStrictEqual(a.months(), ['JAN:1', 'FEB:0']);
  assert.deepStrictEqual(a.asked, []);
});

test('two months away: both are named, the screen is empty again', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('01DEC'));
  a.paste(rows('01JAN'));
  const b = app([2027, 3, 5], a.disk);
  assert.deepStrictEqual(b.months(), ['MAR:0', 'APR:0']);
  assert.match(b.html(), /DEC and JAN are over/);
});

// What v2.0.31 saved: a month each with `idx`, and the month it was set for.
test('from v2.0.31: DEC and JAN with numbers and marks are all kept, on the old last day and after', () => {
  const dec = [day('30NOV', 4, 8), day('30DEC', 6, 6)], jan = [day('31DEC', 3, 5), day('01JAN', 7, 2)];
  const slot = (id, code, idx, days) => ({ id, label: id, monthCode: code, idx, asOf: '', meta: '', days });
  const disk = { 'res_coverage.state': JSON.stringify({ activeTab: 'both', trades: { '30DEC': 'drop', '01JAN': 'pick' }, period: 2026 * 12 + 11, gone: [],
    months: { current: slot('current', 'DEC', 2026 * 12 + 11, dec), next: slot('next', 'JAN', 2027 * 12, jan) } }) };
  for (const [today, months] of [[[2026, 12, 30], ['DEC:2', 'JAN:2']], [[2026, 12, 31], ['DEC:2', 'JAN:2']], [[2027, 1, 1], ['JAN:2', 'FEB:0']], [[2027, 1, 3], ['JAN:2', 'FEB:0']]]) {
    const a = app(today, { ...disk });
    assert.deepStrictEqual(a.months(), months, String(today));
    const all = a.rc.getState().months;
    assert.strictEqual(JSON.stringify([all.previous, all.current, all.next].filter((m) => m.monthCode === 'DEC')[0].days), JSON.stringify(dec));
    assert.deepStrictEqual(a.marks(), ['01JAN', '30DEC']);
    assert.doesNotMatch(a.html(), /is over/);
  }
});

// What v2.0.30 saved: no `period`, no `idx`.
const old = (current, next, trades = {}) => ({ 'res_coverage.state': JSON.stringify({
  activeTab: 'both', trades,
  months: {
    current: { id: 'current', label: 'Current Month', monthCode: current[0], asOf: '', meta: '', days: current[1] },
    next: { id: 'next', label: 'Next Month', monthCode: next[0], asOf: '', meta: '', days: next[1] },
  },
}) });
const day = (date, reqd = 9, avail = 7) => ({ date, dayNum: +date.slice(0, 2), month: date.slice(2), reqd, avail, margin: avail - reqd });

test('from v2.0.30: the SEP / OCT defaults without days become the right months', () => {
  assert.deepStrictEqual(app([2026, 12, 29], old(['SEP', []], ['OCT', []])).months(), ['DEC:0', 'JAN:0']);
});

test('from v2.0.30: imported days, numbers and marks are all kept', () => {
  const dec = [day('01DEC', 4, 8), day('02DEC', 6, 6)], jan = [day('31DEC', 3, 5), day('01JAN', 7, 2)];
  for (const disk of [old(['DEC', dec], ['JAN', jan], { '01DEC': 'drop', '01JAN': 'pick' }),
                      old(['JAN', jan], ['DEC', dec], { '01DEC': 'drop', '01JAN': 'pick' })]) {   // stored the wrong way round
    const a = app([2026, 12, 29], disk);
    assert.deepStrictEqual(a.months(), ['DEC:2', 'JAN:2']);
    assert.strictEqual(JSON.stringify(a.rc.getState().months.current.days), JSON.stringify(dec));
    assert.strictEqual(JSON.stringify(a.rc.getState().months.next.days), JSON.stringify(jan));
    assert.deepStrictEqual(a.marks(), ['01DEC', '01JAN']);
    assert.doesNotMatch(a.html(), /is over/);
  }
});

test('from v2.0.30: saved days keep their own month; a finished one goes with the line, a mark without a day too', () => {
  const a = app([2026, 12, 29], old(['SEP', [day('01SEP')]], ['JAN', [day('01JAN')]], { '01SEP': 'drop', '05NOV': 'drop' }));
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:1']);
  assert.match(a.html(), /SEP is over/);
  assert.deepStrictEqual(a.marks(), []);
});

test('from v2.0.30: a seed under letters that are no month is left alone', () => {
  const xyz = [{ date: '01XYZ', dayNum: 1, month: 'XYZ', reqd: 2, avail: 3, margin: 1 }];
  assert.deepStrictEqual(app([2026, 12, 29], old(['XYZ', xyz], ['OCT', []])).months(), ['XYZ:1', 'JAN:0']);
});

test('Reset clears the month\'s marks and only those', () => {
  const a = app([2026, 12, 29]);
  a.paste(rows('01DEC'));
  a.paste(rows('01JAN'));
  a.rc.setTradeAction('01DEC', 'drop');
  a.rc.setTradeAction('01JAN', 'pick');
  a.rc.resetMonth('current');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:1']);
  assert.deepStrictEqual(a.marks(), ['01JAN']);
});

test('Manual Seed: the right month and the bid period\'s days, across the year too', () => {
  const a = app([2026, 12, 29]);
  a.rc.seedMonthPrompt('current');
  a.rc.seedMonthPrompt('next');
  assert.deepStrictEqual(a.asked.map((q) => q[1]), ['DEC', '31', 'JAN', '30']);
  assert.deepStrictEqual(a.months(), ['DEC:31', 'JAN:30']);
  assert.deepStrictEqual([a.dates('current')[0], a.dates('current')[30]], ['01DEC', '31DEC']);
  assert.deepStrictEqual([a.dates('next')[0], a.dates('next')[29]], ['01JAN', '30JAN']);
  const length = (today) => { const b = app(today); b.rc.seedMonthPrompt('current'); return b.dates('current').length; };
  assert.strictEqual(length([2027, 2, 10]), 30);       // 31 Jan – 1 Mar
  assert.strictEqual(length([2028, 2, 10]), 31);       // leap year
  assert.strictEqual(length([2027, 3, 10]), 30);       // 2 – 31 Mar
});

test('Manual Seed: typed month and days; more days than the month has are not made up', () => {
  const a = app([2026, 12, 29]);
  a.answers.prompt = ['jan', '40'];
  a.rc.seedMonthPrompt('current');                     // JAN belongs in Next
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:30']);
  a.answers.prompt = ['xx', '30'];
  a.rc.seedMonthPrompt('current');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:30']);
  a.answers.prompt = ['JAN', '30'];
  a.answers.confirm = false;
  a.rc.seedMonthPrompt('current');
  assert.deepStrictEqual(a.months(), ['DEC:0', 'JAN:30'], 'numbers are not replaced without a yes');
});

test('the trade verdict for the same numbers is what it was', () => {
  const a = app([2026, 12, 29]);
  const map = { '01DEC': day('01DEC', 4, 8), '02DEC': day('02DEC', 6, 5) };
  const verdict = (t) => a.rc.evaluateTripTrade(map, t).status;
  assert.deepStrictEqual([verdict({ '01DEC': 'drop' }), verdict({ '02DEC': 'drop' }), verdict({ '01DEC': 'drop', '02DEC': 'pick' }),
                          verdict({ '02DEC': 'drop', '01DEC': 'pick' }), verdict({ '02DEC': 'pick' }), verdict({})],
                         ['PASS', 'FAIL', 'PASS', 'FAIL', 'PASS', 'IDLE']);
});
