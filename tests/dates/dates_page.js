'use strict';

// The trip-date code of index.html, by name, in a Node sandbox (no browser): the occurrence engine, the filters,
// favourites, pre-awards, the calendars and the crossed-out dates. PB_HTML = another index.html to run it on.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const L = html.split('\n');

// The source of a function: from its `function name(` line to the closing brace with the same indent.
function grab(name) {
  const i = L.findIndex((l) => new RegExp('^\\s*function ' + name + '\\(').test(l));
  if (i < 0) return '';                            // not in this version
  const indent = L[i].match(/^\s*/)[0];
  let j = i;
  if (!/}\s*(\/\/.*)?$/.test(L[i])) while (L[j] !== indent + '}') j++;
  return L.slice(i, j + 1).join('\n');
}
// A `window.name = function(…) { … };` block.
function grabWindow(name) {
  const i = L.findIndex((l) => l.trim().startsWith('window.' + name + ' = function'));
  const indent = L[i].match(/^\s*/)[0];
  let j = i;
  while (L[j] !== indent + '};') j++;
  return L.slice(i, j + 1).join('\n');
}
function between(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('not found in index.html: ' + from);
  return html.slice(a, b);
}

// The code under test, cut out of the page once: it's the same for every load().
let code = null;
function source() {
  if (code) return code;
  const names = ['parseBPDate', 'localDKey', 'deriveBidPeriodFromMonth', 'getBidPeriodYearMonth', 'bidPeriodRange',
    'dateToKey', 'occurrenceDate', 'occurrenceDateKeys', 'packageDate', 'tripLength', 'bidDays', 'tripDayRule', 'tripEffective', 'computeOccurrences', 'commuteEarlyFrom', 'formatPairingDisplay', 'decToHHMM',
    'pairingCheckInMins', 'pairingCheckOutMins', 'lateNightMins', 'pairingLayovers', 'layoverOn', 'checkPairingPreAwardConflict',
    'buildFavSlotMap', 'favConflictsOnDate', 'occurrenceDayLabel', 'applyFilters', 'senioritySort', 'extraSort', 'creditPerDay', 'renderPairingCalendar'];
  code = between('var DELTA_BID_SCHEDULE = {', 'function deriveBidPeriodFromMonth') +
    names.map(grab).join('\n') + '\n// ' +
    between('// FILTER MATCHING — does a pairing match', '// \'Dec 6\' for a') +
    ['pbShowGreyReason', 'pbPreAwardsConflicts', 'pbLoadExcludedOccurrences'].map(grabWindow).join('\n');
  return code;
}

// state: appState fields. Returns the sandbox: its functions and appState.
function load(state) {
  const els = {};
  const el = (id) => (els[id] = els[id] || { id, style: {}, innerHTML: '', textContent: '', value: '' });
  const c = {
    console,
    appState: Object.assign({
      pairings: [], filteredPairings: [], favorites: new Map(), avoided: new Set(), preAwards: new Map(),
      excludedOccurrences: new Map(), survivingMap: new Map(), occurrenceFilters: [], calYear: 2026, calMonth: 0,
    }, state),
    document: { getElementById: el },
    PB: { modules: { active: () => null }, bus: { on() {} } },
    SENIORITY_SORTS: {}, _sort: 'number', _favFilterActive: false, _paFilterActive: false, COMMUTE_MORNING_MINS: 300, COMMUTE_EARLY_DEFAULT: 120,
    saveBidFilters() {}, renderTripList() {}, renderCalendar() {},
    isFavorite: (n) => c.appState.favorites.has(n), getFavoriteTier: () => 1, favPairingColor: () => 'c',
    els,
  };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(source(), c, { filename: 'index.html#dates' });
  return c;
}

module.exports = { html, load, between };
