'use strict';

// "Clear" (FDP / LATT) and "Reset" (30 / 168): afterwards the page is as on first opening, now and after a reload.
// A new input: give it its first value in freshInputs() and a way to fill it in here. Made-up duty.

const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { openPage, html, pageSource, restSource } = require('./far117_page.js');

const TEXT = 'Rpt- 0600 24DEC\nDL9001 : ATL-MCO\nDep- 0651 24DEC\nArr- 0924 24DEC\nBlk- 2:33\n';
const NOW = '2026-12-24T18:00:00Z';
const plain = (x) => JSON.parse(JSON.stringify(x));
const type = (v, ev) => (e) => { e.value = v; e.fire(ev || 'input'); };
const tick = (e) => { e.checked = true; e.fire('change'); };
const choose = (v) => (e) => e.choose(v);

// every control in this HTML that holds an input
const controls = (h) => [...h.matchAll(/<(?:input|select|textarea)\b[^>]*?\bid="([^"]+)"[^>]*|<div class="segmented" id="([^"]+)"/g)]
  .filter((m) => !/type="file"/.test(m[0])).map((m) => m[1] || m[2]).filter((id) => id !== 'f117-tab');
// every field of the state object that the code gives a value
const fields = (src, name) => new Set([...src.matchAll(new RegExp('\\b' + name + '\\.(\\w+)\\s*=(?!=)', 'g'))].map((m) => m[1]));

function fillAll(page, h, how) {
  const ids = controls(h);
  assert.deepStrictEqual(ids.filter((id) => !how[id]), [], 'a new input: fill it in here too, and give it its first value in freshInputs()');
  assert.deepStrictEqual(Object.keys(how).filter((id) => !ids.includes(id)), []);
  ids.forEach((id) => how[id](page(id)));
}
const differ = (a, b, except) => assert.deepStrictEqual(Object.keys(b).filter((k) => !except.includes(k) && JSON.stringify(a[k]) === JSON.stringify(b[k])), [], 'not filled in by this test');

const FDP = { 'f117-report': type('0600'), 'f117-depApt': type('MCO'), 'f117-date': type('2026-12-25', 'change'), 'f117-segs': type('4'), 'f117-crew': choose('4pilot'), 'f117-rest': choose('3'),
  'f117-base': type('ATL'), 'f117-rap-on': tick, 'f117-rap-start': type('0300', 'blur'), 'f117-latt-block': type('2:33'), 'f117-latt-txout': type('15'), 'f117-latt-flight': type('1:35'), 'f117-latt-txin': type('8'), 'f117-not-acclimated': tick, 'f117-read-text': type(TEXT + 'x') };
const ZONES = { XQX: { like: 'ATL' }, XQY: { mins: -300, date: '2026-12-24' } };

test('FDP / LATT: after Clear everything is as on first opening, also after a reload; airport answers stay', () => {
  const first = openPage(null, NOW), firstPage = first.whole();
  first.el('f117-reset').fire('click');
  const firstSaved = first.saved();

  // the zone choice has no control on the page any more, but an older version can have saved one
  const p = openPage({ tzMode: 'manual', tzManualZone: 'Asia/Tokyo', aptZones: ZONES }, NOW);
  p.paste(TEXT);
  fillAll(p.el, p.whole(), FDP);
  p.el('f117-report').fire('blur');
  p.calc(); p.latt();
  assert.ok(p.results() && p.lattCard() && p.whole().includes('What it read') && p.window._f117LastOcrText);
  differ(p.saved(), firstSaved, []);

  p.el('f117-reset').fire('click');
  assert.strictEqual(p.whole(), firstPage);
  assert.deepStrictEqual([p.results(), p.lattCard(), p.window._f117LastOcrText], ['', '', '']);
  assert.deepStrictEqual(p.saved(), { ...firstSaved, aptZones: ZONES });
  assert.strictEqual(openPage(p.saved(), NOW).whole(), firstPage);
});

test('FDP / LATT: the next duty after Clear gives what it gives on a fresh page', () => {
  const used = openPage({ crewType: '4pilot', restClass: '1', rapEnabled: true, rapStartRaw: '0100', baseCity: 'LAX', reportRaw: '2300', segments: 6 }, NOW), fresh = openPage(null, NOW);
  used.calc();
  used.el('f117-reset').fire('click');
  assert.deepStrictEqual(plain(used.paste(TEXT)), plain(fresh.paste(TEXT)));
  assert.strictEqual(used.results(), fresh.results());
});

const REST = { 'r168-mode': choose('ended'), 'r168-date': type('2026-12-20', 'change'), 'r168-time': type('10:00'), 'r168-pdate': type('2026-12-22', 'change'), 'r168-ptime': type('08:00') };

test('30 / 168: after Reset everything is as on first opening, also after a reload the next day', () => {
  const open = (state, now) => { const p = openPage(null, now || NOW, { 'far117.tab': 'rest', ...(state && { 'rest168.state': state }) }); p.host = p.el('f117-rest-host'); p.r = (id) => p.host.querySelector('#' + id); return p; };
  const first = open(), firstPage = first.host.innerHTML;
  first.r('r168-reset').fire('click');
  const firstSaved = first.stored['rest168.state'];

  const p = open();
  fillAll(p.r, firstPage, REST);
  p.r('r168-calc').fire('click');
  assert.ok(p.r('r168-results').innerHTML);
  differ(p.stored['rest168.state'], firstSaved, []);

  p.r('r168-reset').fire('click');
  assert.strictEqual(p.host.innerHTML, firstPage);
  assert.strictEqual(p.r('r168-results').innerHTML, '');
  assert.deepStrictEqual(p.stored['rest168.state'], firstSaved);
  assert.strictEqual(open(p.stored['rest168.state'], '2026-12-25T18:00:00Z').host.innerHTML, open(null, '2026-12-25T18:00:00Z').host.innerHTML);
});

test('no field of the two pages is outside the first values that Clear puts back', () => {
  const p = openPage(null, NOW, { 'far117.tab': 'rest' });
  p.el('f117-rest-host').querySelector('#r168-reset').fire('click');
  const f = openPage(null, NOW); f.el('f117-reset').fire('click');
  const own = (src, name, saved, others) => assert.deepStrictEqual([...fields(src, name)].filter((k) => !(k in saved) && !others.includes(k)), [], name + ': put it in freshInputs()');
  own(pageSource, 'F', f.saved(), ['result', '_countdownTimer']);
  own(restSource, 'R', p.stored['rest168.state'], ['result', '_tickTimer']);
});

test('the button says Clear', () => {
  assert.match(openPage(null, NOW).whole(), /<button[^>]*id="f117-reset"[^>]*>[^<]*Clear<\/button>/);
});

test('the question before it: yes, no, and a browser that blocks such windows (own window, not silence)', () => {
  const a = html.indexOf('PB.ui = {'), src = html.slice(a, html.indexOf('\n};', a) + 3);
  const ask = (confirm) => {
    let t = 0, done = 0; const windows = [];
    const sb = { PB: {}, Date: { now: () => t }, confirm: confirm && ((m) => { const r = confirm(m); t += r.ms; if (r.fail) throw new Error('blocked'); return r.yes; }) };
    sb.window = sb;
    vm.runInNewContext(src, sb);
    const btn = {};
    sb.PB.escapeHtml = String;
    sb.PB.ui.modal = (o) => { const w = { o, closed: 0, close() { w.closed++; }, el: { querySelector: (s) => btn[s] || (btn[s] = { addEventListener(e, fn) { this.press = fn; }, focus() {} }) } }; windows.push(w); return w; };
    sb.PB.ui.ask({ text: 'Clear it?', ok: 'Clear', onYes: () => { done++; } });
    return { done: () => done, windows, btn };
  };
  const yes = ask(() => ({ yes: true, ms: 0 }));                       // at once: the Android app answers for the pilot
  assert.deepStrictEqual([yes.done(), yes.windows.length], [1, 0]);
  const no = ask(() => ({ yes: false, ms: 900 }));
  assert.deepStrictEqual([no.done(), no.windows.length], [0, 0]);
  for (const blocked of [() => ({ yes: false, ms: 1 }), () => ({ yes: undefined, ms: 0 }), () => ({ ms: 0, fail: true }), null]) {
    const b = ask(blocked);
    assert.deepStrictEqual([b.done(), b.windows.length], [0, 1]);
    assert.ok(b.windows[0].o.body.includes('Clear it?'));
    b.btn['[data-ask-no]'].press();
    assert.deepStrictEqual([b.done(), b.windows[0].closed], [0, 1]);
    b.btn['[data-ask-yes]'].press();
    assert.deepStrictEqual([b.done(), b.windows[0].closed], [1, 2]);
  }
});
