'use strict';

// "How to use PairBoard" (PB.help in index.html) must stay true. This fails when a screen has no help, the help names a
// screen or a label that is gone, a line is too long, or a new setting / action has no decision: help line or not needed.
// PB_HTML = another index.html to run it on.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');

function between(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a + from.length);
  assert.ok(a >= 0 && b > a, 'not in index.html: ' + from);
  return html.slice(a, b);
}
const BLOCK = between('/* PB.help: start */', '/* PB.help: end */');
const box = { PB: {} };
vm.createContext(box); vm.runInContext(BLOCK, box, { filename: 'index.html#help' });
const help = JSON.parse(JSON.stringify(box.PB.help));
const rest = html.replace(BLOCK, '').split('\n');                 // the app without the help's own words

// Every screen the menu shows (a hidden module, Settings, is not in the menu)
const screens = [...html.matchAll(/PB\.modules\.register\(\{\s*id: '([^']+)',\s*title: '([^']+)',\s*icon: '[^']+',(\s*hidden: true)?/g)]
  .filter((m) => !m[3]).map((m) => m[1]);
const sections = [['start', help.start], ...Object.entries(help.screens), ...help.about.map((a) => [a.id, a.lines]), ['good', help.good]];
const lines = sections.flatMap(([where, list]) => list.map((l) => ({ where, ...l })));

test('every screen in the menu has help, and help names no screen that is gone', () => {
  assert.strictEqual(screens.length, [...html.matchAll(/PB\.modules\.register\(/g)].length - 1, 'a screen is registered in a way this test can\'t read');
  assert.deepStrictEqual(screens.filter((id) => !help.screens[id]), [], 'screens without help');
  assert.deepStrictEqual(Object.keys(help.screens).filter((id) => !screens.includes(id)), [], 'help for screens that are gone');
});

test('at most 12 words a line, 5 lines a screen, 3 steps', () => {
  const long = lines.filter((l) => (l.b + ' ' + l.t).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length > 12);
  assert.deepStrictEqual(long.map((l) => l.where + ': ' + l.b + ' ' + l.t), []);
  for (const [where, list] of sections) assert.ok(list.length >= 1 && list.length <= 5, where + ' has ' + list.length + ' lines');
  assert.strictEqual(help.start.length, 3);
});

// Each entry of a line's `at` is [label, anchor]: the anchor (an id or a bit of code) is on exactly one line of the app,
// and the label stands on that line as text the pilot sees.
test('every button, tab and setting the help names is still there under that name', () => {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wrong = [];
  for (const l of lines) for (const [label, anchor] of l.at || []) {
    const found = rest.filter((x) => x.includes(anchor));
    if (found.length !== 1) wrong.push(l.where + ' "' + l.b + '": ' + anchor + ' is on ' + found.length + ' lines, not 1');
    else if (!new RegExp('[>\'"]\\s*' + esc(label) + '\\s*[<\'"]').test(found[0])) wrong.push(l.where + ' "' + l.b + '": "' + label + '" is not at ' + anchor);
  }
  assert.deepStrictEqual(wrong, []);
});

// ── Settings switches and the actions of FAR 117, Rotation and ⋯ ──
// Something new here fails the test until someone decides: name the help line that covers it, or null (not needed).
const SETTINGS = {
  'pref-theme': null, 'pref-tf': null, 'pref-df': null, 'pref-fdow': null, 'pref-base': null, 'pref-seat': null, 'pref-equip': null,
  'pref-crew': null, 'pref-table': null, 'pref-latt': null, 'pref-commute-ci': null, 'pref-commute-co': null, 'pref-commute-early': null,
  'pref-card-strip': 'pairings/Strip', 'pref-card-dots': 'pairings/Strip', 'pref-card-menu': 'pairings/☆ ⊘ ⋯',
  'pref-short-rest': null, 'pref-diag-badge': null, 'pref-verbose': null, 'pb-pdf-delete': null, 'pb-clear-prefs': null,
  'pb-force-update-btn': null, 'pb-btn-download-asset': 'good/Offline', 'pb-btn-clear-asset': null,
};
const FAR117 = {
  'f117-tab': 'far117/30 / 168 Rest', 'f117-calc': 'far117/FDP / LATT', 'f117-ocr-btn': 'far117/📸 📝', 'f117-paste-btn': 'far117/📸 📝',
  'f117-reset': 'far117/↺ Clear', 'f117-crew': null, 'f117-rest': null, 'f117-rap-on': 'far117/On RAP', 'f117-not-acclimated': 'far117/On RAP', 'f117-latt-calc': 'far117/FDP / LATT',
  'f117-clear-legs': null, 'pbCloseFar117PasteModal': null, 'pbProcessFar117PastedText': 'far117/📸 📝', 'f117-read-more': 'far117/📸 📝',
  'f117-duty': 'far117/📸 📝', 'f117-read-again': null, 'f117-read-undo': null, 'pbOpenFar117PasteModal': 'far117/📸 📝', '_f117ToggleDH': null, '_f117RemoveLeg': 'far117/📸 📝', 'pb-apt-tz-ok': null, 'pb-apt-tz-skip': null,
  'f117-tzmode': null, 'f117-set-zone': null, 'f117-view-table': null, 'r168-reset': 'far117/↺ Clear', 'r168-mode': null,
  'r168-calc': 'far117/30 / 168 Rest',
};
const ROTATION = {
  '*-read': 'rotation/Read', '*-clear': null, '*-drop': 'rotation/Read', 'data-pick-rot': null, 'data-copy-raw': null,
  'data-correct': null, '*-go': 'rotation/Find the original', 'rot-want-orig': 'rotation/Find the original', 'data-match': null, 'rot-copy': null,
};
const MENU = {
  best: 'pairings/☆ ⊘ ⋯', maybe: 'pairings/☆ ⊘ ⋯', avoid: 'pairings/☆ ⊘ ⋯', open: 'pairings/Tap a trip', pdf: null,
  award: 'pairings/☆ ⊘ ⋯', refuse: 'pairings/☆ ⊘ ⋯', compare: 'pairings/☆ ⊘ ⋯', similar: 'pairings/☆ ⊘ ⋯', share: null,
  copy: 'pairings/☆ ⊘ ⋯', note: 'pairings/☆ ⊘ ⋯',
};

// The name of each control in a piece of the app: its id, else what it calls, else its data- attribute
function controls(src) {
  const out = new Set();
  for (const m of src.matchAll(/<(?:button\b|input type="checkbox")/g)) {
    const s = src.slice(m.index, m.index + 260).split('</button>')[0];
    const id = s.match(/\bid="(?:' \+ id \+ '(-[a-z]+)|([^"']+))"/);
    const other = s.match(/onclick="window\.(\w+)/) || s.match(/\s(data-(?!v\b|icon\b)[a-z-]+)=/) || s.match(/class="[^"]*\b((?:f117|pb-btn)-[a-z-]+)/);
    if (/^<button class="(segmented__item|toggle|pb-port-modal__close)/.test(s) && !/onclick/.test(s)) continue;     // counted by their group
    out.add(id ? (id[1] ? '*' + id[1] : id[2]) : other ? other[1] : s.slice(0, 80));
  }
  for (const m of src.matchAll(/segmented\('([^']+)'/g)) out.add(m[1]);
  return [...out];
}
function decided(found, list, what) {
  assert.deepStrictEqual(found.filter((k) => !(k in list)), [], what + ': new, decide "help line or not needed" in tests/help/help.test.js (and PB.help)');
  assert.deepStrictEqual(Object.keys(list).filter((k) => !found.includes(k)), [], what + ': gone, take it out of this test (and check PB.help)');
  const names = new Set(lines.map((l) => l.where + '/' + l.b));
  assert.deepStrictEqual(Object.values(list).filter((v) => v && !names.has(v)), [], what + ': points at a help line that is gone');
}

test('every Settings switch is decided', () => {
  const src = between('(function registerSettings()', '/* ----- Settings UI helpers ----- */');
  const found = new Set();
  for (const m of src.matchAll(/(?:segmented|toggle|select|input)\('([^']+)'/g)) found.add(m[1]);
  for (const m of src.matchAll(/rowButton\('[^']*', '[^']*', '([^']+)'/g)) found.add(m[1]);
  for (const m of src.matchAll(/<button[^>]*\bid="([^"']+)"/g)) found.add(m[1]);
  for (const m of src.matchAll(/<button[^>]*\b(pb-btn-[a-z-]+)/g)) found.add(m[1]);
  decided([...found], SETTINGS, 'Settings');
});

test('every FAR 117 and 30/168 action is decided', () => {
  const a = html.indexOf('</script>', html.indexOf('/* ----- Settings UI helpers ----- */'));   // the FAR 117 and 30/168 scripts
  decided(controls(html.slice(a, html.indexOf('PAIRINGS DATA LAYER + PAIRINGS MODULE', a))), FAR117, 'FAR 117');
});

test('every Rotation action is decided', () => {
  decided(controls(between('// ROTATION MODULE', '// RESERVE MODULE')), ROTATION, 'Rotation');
});

test('every ⋯ action is decided', () => {
  const acts = between('  var acts = {', '\n  };');
  decided([...acts.matchAll(/^    (\w+):/gm)].map((m) => m[1]), MENU, '⋯ menu');
});

// ── what a pilot who never saw My Bid's month must find ──
const MUST = {
  loop: ['＋', 'Slider', 'Typical month', 'Change one thing'],
  lists: ['Standing', 'Current', 'New month', 'Copy', 'Gold edge'],
  dots: ['Ring', 'Line', 'Day', 'Trip', 'Ranking dots'],
  month: ['Three numbers', '↻', 'Tap a day', 'PBS filled this in', 'PBS forced this trip'],
  limits: ['An estimate', 'Regular lines only', '⚠ at ⓘ'],
  legal: ['Rest', 'Duty', 'Flying', 'Last month', 'Not a legality check'],
};
test('the month in My Bid is explained: no entry missing, the limits as the engine has them', () => {
  for (const [id, names] of Object.entries(MUST)) {
    const a = help.about.find((x) => x.id === id);
    assert.ok(a && a.title, 'no help about ' + id);
    assert.deepStrictEqual(names.filter((n) => !a.lines.some((l) => l.b === n)), [], id + ': missing');
  }
  const N = { }; new Function('PB', between('/* PB.simNumbers: start */', '/* PB.simNumbers: end */'))(N);
  const L = N.simNumbers.legal, legal = Object.fromEntries(help.about.find((x) => x.id === 'legal').lines.map((l) => [l.b, l.t]));
  assert.match(legal.Rest, new RegExp('in ' + L.within / 60 + '\\. PairBoard keeps ' + L.freeInRowMin / 60));
  assert.match(legal.Duty, new RegExp(L.dutyMin / 60 + ' duty hours in ' + L.dutyWithin / 60));
  assert.match(legal.Flying, new RegExp(L.flightMin / 60 + ' flight hours in ' + L.flightWithin / 60));
});
