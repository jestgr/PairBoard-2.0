'use strict';

// The bid's own code out of index.html in a Node sandbox: PB.bid, the words, FILTER MATCHING with the numbers of each line.
// Made-up trips. PB_HTML = another index.html to run it on.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
function between(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('not in index.html: ' + from);
  return html.slice(a, b);
}
const pad = (n) => String(n).padStart(2, '0');
const plain = (x) => JSON.parse(JSON.stringify(x));      // out of the sandbox: the same kind of object
const CITIES = { BOS: 'Boston', SAN: 'San Diego', MIA: 'Miami' };

function load(filters) {
  const range = { start: new Date(2027, 0, 1), end: new Date(2027, 0, 31) };
  const c = {
    console, window: { _appStateRef: { bidPeriodStart: '2027-01-01' } },
    PB: { pairings: { commuteEarlyFrom: (p) => p.checkOutEarliest || 0 }, cityName: (x) => CITIES[x] || x },
    appState: { occurrenceFilters: filters || [] },
    bidDays: (p) => p.days, bidPeriodRange: () => range, computeOccurrences: (p) => p.starts,
    pairingCheckInMins: (p) => p.ci, pairingCheckOutMins: (p) => p.co, lateNightMins: (m) => m, commuteEarlyFrom: () => 0,
    pairingCheckInStation: () => 'BAS', pairingCheckOutStation: () => 'BAS', pairingWorkStartStation: () => 'BAS', pairingWorkEndStation: () => 'BAS',
    pairingLayovers: (p) => p.layovers || [], pairingMaxDutyLegs: (p) => p.legs || 1, pairingTotalLegs: (p) => (p.legs || 1) * p.days,
    flightLegs: (d) => d.legs || [], deadheadEnds: () => ({ front: false, back: false }),
    occurrenceDate: (k, o) => { const a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2] + (o || 0)); },
    dateToKey: (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
    parseBPDate: (s) => { const m = String(s).split('-'); return new Date(+m[0], +m[1] - 1, +m[2]); },
    localDKey: (y, mo, d) => y + '-' + pad(mo + 1) + '-' + pad(d),
  };
  vm.createContext(c);
  const run = (code, name) => vm.runInContext((code.startsWith('function') ? '' : '// ') + code, c, { filename: 'index.html#' + name });
  run(between('// PBS BID DOCUMENT — bid lines as data', '// FILTER BUILDER — Avoid/Award mode filters'), 'bid');
  for (const f of ['layoverOn', 'dutyOn']) run(between('function ' + f + '(', '\n}\n') + '\n}\n', f);
  run(between('// FILTER MATCHING — does a pairing match', '// ── end of MY BID, THE NUMBERS ──'), 'filters');
  return c;
}

// starts: days of January 2027 (the 1st is a Friday); cities: one overnight a day
const jan = (...days) => days.map((d) => '2027-01-' + pad(d));
const trip = (number, days, starts, cities, more) => Object.assign({
  number, days, starts: jan(...starts), layoverStations: cities || [], creditHours: 5 * days, blockHours: 4 * days, tafbHours: 24 * days - 12, ci: 480, co: 1020,
  layovers: (cities || []).map((city, i) => ({ city, durationMins: 900, dayIdx: i })),
  tripDays: Array.from({ length: days }, (_, i) => ({ legs: [{}], nights: i < days - 1 ? [i, i] : null, on: [i, i] })),
}, more);
const F = (mode, type, subtype, params, and) => Object.assign({ type, mode, params }, subtype ? { subtype } : {}, and ? { and } : {});

module.exports = { html, between, load, plain, trip, jan, F };
