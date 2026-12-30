'use strict';

// What is on the screen is what counts, or there is no result: a RAP without a start, an emptied or unreadable field,
// a result from before the last change, a paste over an earlier duty. Made-up duties.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-24', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', legs: [], reportRaw: '0800', reportMins: 480, rapEnabled: false, rapStartRaw: '',
  latt: { blockRaw: '0200', taxiOutRaw: '', taxiInRaw: '' }, ...o });
const type = (p, id, v, ev = 'input') => { const e = p.el(id); e.value = v; e.fire(ev); };
const leave = (p, id, v) => { type(p, id, v); p.el(id).fire('blur'); };
const LEGS = 'DL9001 : ATL-MCO\nDep- 0900 24DEC  Arr- 1030 24DEC  Blk- 1:30\nDL9002 : MCO-LGA\nDep- 1200 24DEC  Arr- 1445 24DEC  Blk- 2:45';
const PASTE = 'Rpt- 0800 24DEC\n' + LEGS;

function noLimit(p, why, how) {
  const shown = text(p.results()), latt = text(p.lattCard());
  assert.match(shown, why, how);
  assert.doesNotMatch(shown, /Max FDP|LLBI|FDP Timeline/, how);
  assert.doesNotMatch(latt, /Latest|Cautious|To LATT|Block-In/, how);
}

for (const start of ['', '9999', '2460', 'abc', '3']) {
  test('RAP on, start "' + start + '": no limit and no latest takeoff, on every way to a result', () => {
    const RAP = /Enter the RAP start/, rap = { rapEnabled: true, rapStartRaw: start };
    const ways = {
      reload: () => openPage(state(rap), NOW),
      calculate: () => { const p = openPage(state(rap), NOW); p.calc(); return p; },
      latt: () => { const p = openPage(state(rap), NOW); p.latt(); return p; },
      paste: () => { const p = openPage(state(rap), NOW); p.paste(PASTE); return p; },
      'read again (as a screenshot)': () => { const p = openPage(state(rap), NOW); p.paste(PASTE + ' '); type(p, 'f117-read-text', PASTE); p.el('f117-read-again').fire('click'); return p; },
      'switched on after a result': () => { const p = openPage(state(), NOW); p.latt(); const c = p.el('f117-rap-on'); c.checked = true; c.fire('change'); return p; },
      'deadhead switched': () => { const p = openPage(state(rap), NOW); p.paste(PASTE); p.window._f117ToggleDH(0); return p; },
    };
    for (const [how, go] of Object.entries(ways)) noLimit(go(), RAP, how);
    const p = ways.latt();
    assert.match(text(p.lattCard()), RAP);
  });
}

test('a good RAP start that is emptied or spoiled no longer counts, also after a reload', () => {
  for (const v of ['', '9999']) {
    const p = openPage(state({ rapEnabled: true, rapStartRaw: '0300' }), NOW);
    assert.match(text(p.results()), /RAP limit/);
    leave(p, 'f117-rap-start', v);
    p.calc();
    noLimit(p, /Enter the RAP start/, v);
    p.latt();
    noLimit(p, /Enter the RAP start/, v);
    assert.strictEqual(p.saved().rapStartRaw, v);
    noLimit(openPage(p.saved(), NOW), /Enter the RAP start/, 'reload');
  }
});

test('a good start, and RAP off, give what they gave', () => {
  assert.strictEqual(openPage(state({ rapEnabled: true, rapStartRaw: '0300' }), NOW).calc().llbiZ, 1440);   // 03:00 + 16 = 19:00 ATL
  assert.strictEqual(openPage(state({ rapEnabled: false, rapStartRaw: '' }), NOW).calc().llbiZ, 780 + 840);
});

test('report time emptied or unreadable: no result from the old one, also when the field still has the focus', () => {
  for (const v of ['', '9999', '8']) {
    const p = openPage(state(), NOW);
    p.latt();
    type(p, 'f117-report', v);
    p.calc();
    noLimit(p, /Report time must be/, v);
    p.latt();
    noLimit(p, /Report time must be/, v);
    const again = openPage(p.saved(), NOW);
    assert.doesNotMatch(text(again.results()), /Max FDP/, 'reload');
  }
});

test('segments: empty, 0, 2.5 or 11 is not 1, 1, 2 or 10', () => {
  for (const v of ['', '0', '2.5', '11']) {
    const p = openPage(state({ segments: 6 }), NOW);
    type(p, 'f117-segs', v);
    p.calc();
    noLimit(p, /Enter the number of segments/, v);
    noLimit(openPage(p.saved(), NOW), /Enter the number of segments/, 'reload');
  }
});

// (another number of segments is worked out at once: latt_legs.test.js)
test('any change takes the old result away until Calculate', () => {
  const changes = {
    report: (p) => type(p, 'f117-report', '0900'), airport: (p) => type(p, 'f117-depApt', 'LAX'),
    date: (p) => type(p, 'f117-date', '2026-07-01', 'change'),
    crew: (p) => p.el('f117-crew').choose('3pilot'), rest: (p) => p.el('f117-rest').choose('3'), base: (p) => type(p, 'f117-base', 'LAX'),
    'RAP start': (p) => type(p, 'f117-rap-start', '0200'),
  };
  for (const [how, go] of Object.entries(changes)) {
    const p = openPage(state({ rapEnabled: true, rapStartRaw: '0300' }), NOW);
    p.latt();
    assert.match(text(p.lattCard()), /Latest/);
    go(p);
    noLimit(p, /changed.*Calculate/, how);
    p.calc();
    assert.match(text(p.results()), /Max FDP/, how);
  }
  const p = openPage(state(), NOW);                 // the block time only takes the latest takeoff away
  p.latt();
  type(p, 'f117-latt-block', '0400');
  assert.match(text(p.results()), /Max FDP/);
  assert.doesNotMatch(p.results(), />LATT</);
  assert.strictEqual(p.lattCard(), '');
});

test('a paste never mixes with the duty before it', () => {
  const p = openPage(state({ reportRaw: '1100', reportMins: 660, segments: 2, latt: { blockRaw: '0500', taxiOutRaw: '', taxiInRaw: '' } }), NOW);
  p.paste(LEGS);                                    // no report time in it
  assert.deepStrictEqual([p.saved().reportRaw, p.saved().latt.blockRaw], ['', '']);
  assert.match(p.whole(), /id="f117-latt-block"[^>]*value="1:30"/);          // the first leg's, not the typed 5:00
  noLimit(p, /Report time must be/);
  p.paste('Rpt- 0800 24DEC');                       // no flights in it: how many segments is not known
  assert.deepStrictEqual([p.saved().depApt, p.saved().legs.length, p.saved().latt.blockRaw], ['', 0, '']);
  noLimit(p, /Enter the number of segments/);
});

test('trailing deadhead: a last landing planned after the limit is not shown as the limit', () => {
  const p = openPage(state({ baseCity: 'ATL', reportRaw: '2300', reportMins: 1380 }), NOW);
  p.paste('Rpt- 2300 24DEC\nDL9001 : ATL-MCO\nDep- 2330 24DEC  Arr- 1200 25DEC  Blk- 12:30\nDL9002 : MCO-ATL\nDep- 1300 25DEC  Arr- 1430 25DEC  Blk- 1:30\n');
  p.window._f117ToggleDH(1);
  p.calc();
  const r = text(p.results());
  assert.doesNotMatch(r, /LLBI (17:00Z)/);
  assert.match(r, /LLBI 14:00Z \(\+1\)|LLBI 14:00Z/);      // 23:00 + 10 hours = 09:00 ATL = 14:00Z
  assert.match(r, /planned to land after the limit/);
});

const rest = (o) => { const p = openPage(null, NOW, { 'far117.tab': 'rest', 'rest168.state': { mode: 'started', anchorDate: '2026-12-20', anchorTime: '10:00', proposedDate: '', proposedTime: '', ...o } });
  const h = p.el('f117-rest-host'); return { el: (id) => h.querySelector('#' + id), shown: () => text(h.querySelector('#r168-results').innerHTML) }; };

test('30 / 168: an emptied or unreadable time leaves no result from the old one', () => {
  for (const v of ['', '9999']) {
    const p = rest();
    assert.match(p.shown(), /Latest legal FDP start/);
    const t = p.el('r168-time'); t.value = v; t.fire('input'); t.fire('blur');
    assert.doesNotMatch(p.shown(), /Latest legal FDP start/, v);
    p.el('r168-calc').fire('click');
    assert.match(p.shown(), /Calculation failed/, v);
  }
  const p = rest();
  p.el('r168-date').value = ''; p.el('r168-date').fire('change');
  assert.match(p.shown(), /Anchor date required/);
});

test('30 / 168: a proposed time that can\'t be read is said, and an old verdict goes', () => {
  const p = rest({ proposedDate: '2026-12-23', proposedTime: '08:00' });
  assert.match(p.shown(), /LEGAL/);
  const t = p.el('r168-ptime'); t.value = '9999'; t.fire('input'); t.fire('blur');
  assert.doesNotMatch(p.shown(), /LEGAL/);
  p.el('r168-calc').fire('click');
  assert.doesNotMatch(p.shown(), /LEGAL/);
  assert.match(p.shown(), /proposed time can't be read/i);
});

test('the RAP start field shows only while RAP is on', () => {
  const shown = (on) => openPage(state({ rapEnabled: on, rapStartRaw: '0300' }), NOW).whole().match(/id="f117-rap-time-wrap" style="([^"]*)"/)[1];
  assert.deepStrictEqual([shown(false).match(/display:\w+/g), shown(true).match(/display:\w+/g)], [['display:none'], ['display:flex']]);
});

test('no duty date: said that today counts', () => {
  assert.match(text(openPage(state({ dutyDate: null }), NOW).results()), /No duty date filled in: today's date is used/);
  assert.doesNotMatch(text(openPage(state(), NOW).results()), /No duty date/);
});
