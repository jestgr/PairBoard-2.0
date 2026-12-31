'use strict';

// PB.sim out of index.html on its own, and made-up trips for it.

const { html, between, load, plain } = require('../mybid/mybid_page.js');

const PB = {};
new Function('PB', '// ' + between('// SIMULATE MY MONTH, THE NUMBERS', '// FILTER BUILDER — Avoid/Award mode filters'))(PB);
const sim = PB.sim;

const H = 60, D = 1440;
// day 0 is the first of a 31-day period; day 5 and 6, 12 and 13 … are the weekends
const weekend = (d) => d % 7 >= 5;
function trip(id, day, days, hours, more) {
  const start = day * D + 8 * H, len = Array.from({ length: days }, (_, i) => day + i);
  return Object.assign({ id: String(id), day, days, start, end: (day + days - 1) * D + 18 * H, credit: Math.round(hours * H), rest: 12 * H,
    features: { 'length (day)': days, 'credit/day +1h': hours / days, 'weekend day': len.filter(weekend).length } }, more);
}
// 20 regular lines, no taste unless the test gives one: taste({ 'weekend day': -2 })
const taste = (f) => ({ f: f || {}, city: {} });
const cat = (more) => Object.assign({ name: 'BAS-1-CA', pilots: 25, regularLines: 20, minWindowH: 60, thresholdH: 60, maxWindowH: 80, taste: taste() }, more);
// crew: false = nobody before this pilot, every trip open
const setup = (trips, lines, more) => sim.setup(Object.assign({ trips, groups: [{ lines: lines || [] }], category: cat(), rank: 1, crew: false }, more));
const run = (trips, lines, more, seed) => sim.run(setup(trips, lines, more), seed || 1);
const months = (s, n) => Array.from({ length: n }, (_, i) => sim.run(s, i + 1));
const ids = (m) => m.trips.map((x) => x.trip.id);
const from = (m, line) => m.trips.filter((x) => x.line === line).map((x) => x.trip.id);
const said = (m) => m.lines.map((l) => l.state);
const only = (...list) => new Set(list.map(String));
const off = (n, days, more) => Object.assign({ n, kind: 'off', options: days.map((d) => ({ label: d, fits: (t) => t.day <= d && d < t.day + t.days })) }, more);

module.exports = { PB, html, between, load, plain, sim, H, D, weekend, trip, cat, taste, setup, run, months, ids, from, said, only, off };
