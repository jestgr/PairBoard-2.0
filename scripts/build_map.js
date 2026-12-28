'use strict';

// Makes the map data of the rotation view (PB.mapData in index.html). Not part of the app, only run to renew the data:
//   node scripts/build_map.js <folder with the three source files> [--write]
// Sources, both public domain:
//   Natural Earth  ne_50m_admin_1_states_provinces_lakes.geojson (US states), ne_110m_admin_0_countries.geojson (the rest)
//                  https://github.com/nvkelso/natural-earth-vector (geojson/)
//   OurAirports    airports.csv, https://ourairports.com/data/ (only the airports in the app's own list, AIRPORT_TZ)
// Not OpenFlights: its licence doesn't fit.

const fs = require('node:fs');
const path = require('node:path');

const INDEX = path.join(__dirname, '..', 'index.html');
const START = '// <map-data>', END = '// </map-data>';

// ── Lines ──
// Borders are cut at the points where three areas meet and every piece is simplified once, so neighbours keep one border.
function simplify(rings, tolerance, step) {
  const q = (p) => [Math.round(p[0] / step), Math.round(p[1] / step)], id = (p) => p[0] + ',' + p[1];
  const clean = rings.map((r) => r.map(q).filter((p, i, a) => !i || id(p) !== id(a[i - 1]))).map((r) => r.slice(0, -1)).filter((r) => r.length > 2);
  const near = new Map();
  clean.forEach((r) => r.forEach((p, i) => {
    const k = id(p), s = near.get(k) || new Set();
    s.add(id(r[(i + 1) % r.length])); s.add(id(r[(i + r.length - 1) % r.length]));
    near.set(k, s);
  }));
  const t = tolerance / step;
  function thin(a) {                                     // Douglas-Peucker
    if (a.length < 3) return a;
    const [x, y] = a[0], [u, v] = a[a.length - 1], len = Math.hypot(u - x, v - y);
    let far = 0, at = 0;
    for (let i = 1; i < a.length - 1; i++) {
      const d = len ? Math.abs((u - x) * (y - a[i][1]) - (x - a[i][0]) * (v - y)) / len : Math.hypot(a[i][0] - x, a[i][1] - y);
      if (d > far) { far = d; at = i; }
    }
    return far <= t ? [a[0], a[a.length - 1]] : thin(a.slice(0, at + 1)).concat(thin(a.slice(at)).slice(1));
  }
  return clean.map((r) => {
    let cuts = r.map((p, i) => (near.get(id(p)).size > 2 ? i : -1)).filter((i) => i >= 0);
    if (cuts.length < 2) {                               // an island: cut at its west and east end
      const by = r.map((p, i) => i).sort((a, b) => r[a][0] - r[b][0] || r[a][1] - r[b][1]);
      cuts = [by[0], by[by.length - 1]].sort((a, b) => a - b);
    }
    let out = [];
    cuts.forEach((from, n) => {
      const to = cuts[(n + 1) % cuts.length], part = [];
      for (let i = from; ; i = (i + 1) % r.length) { part.push(r[i]); if (i === to && part.length > 1) break; }
      const turn = id(part[0]) > id(part[part.length - 1]);
      const thinned = turn ? thin(part.reverse()).reverse() : thin(part);
      out = out.concat(thinned.slice(0, -1));
    });
    return out;
  }).filter((r) => r.length > 2);
}
function area(r) { return Math.abs(r.reduce((s, p, i) => { const n = r[(i + 1) % r.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2; }

// Google's polyline code, longitude first: a few characters per point.
function encode(r) {
  let x = 0, y = 0, out = '';
  const put = (v) => { let n = v < 0 ? ~(v << 1) : v << 1; while (n >= 32) { out += String.fromCharCode((32 | (n & 31)) + 63); n >>= 5; } out += String.fromCharCode(n + 63); };
  r.forEach((p) => { put(p[0] - x); put(p[1] - y); [x, y] = p; });
  return out;
}
function ringsOf(features) {
  return features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat());
}

// ── Airports ──
function csv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const US = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Indiana|Kentucky|North_Dakota)|Pacific\/Honolulu)/;
// The airport got a new code; trips from before it, and the app's list, still have the old one.
const RENAMED = { PBI: 'DJT', KIV: 'RMO' };
const SIZE = ['large_airport', 'medium_airport', 'small_airport', 'seaplane_base', 'heliport'];

function positions(zones, rows) {
  const byCode = new Map(), add = (k, r) => { if (k) byCode.set(k, (byCode.get(k) || new Set()).add(r)); };
  rows.forEach((r) => { if (SIZE.includes(r.type)) { add(r.iata_code, r); if (r.iso_country === 'US') { add(r.local_code, r); if (/^K/.test(r.gps_code)) add(r.gps_code.slice(1), r); } } });
  const found = {}, missing = [];
  Object.keys(zones).sort().forEach((code) => {
    const us = US.test(zones[code]);
    const all = [...(byCode.get(code) || byCode.get(RENAMED[code]) || [])].filter((r) => (r.iso_country === 'US') === us)
      .sort((a, b) => (b.iata_code === code) - (a.iata_code === code) || SIZE.indexOf(a.type) - SIZE.indexOf(b.type));
    if (!all.length) { missing.push(code); return; }
    found[code] = [+all[0].latitude_deg, +all[0].longitude_deg];
  });
  return { found, missing };
}

function build(dir, html) {
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const states = JSON.parse(read('ne_50m_admin_1_states_provinces_lakes.geojson')).features.filter((f) => f.properties.iso_a2 === 'US');
  const world = JSON.parse(read('ne_110m_admin_0_countries.geojson')).features.filter((f) => !/^(USA|ATA)$/.test(f.properties.ADM0_A3));
  const a = html.indexOf('const AIRPORT_TZ = {'), list = html.slice(html.indexOf('{', a), html.indexOf('};', a) + 1);
  const zones = new Function('return ' + list)();
  const { found, missing } = positions(zones, csv(read('airports.csv')));
  const b36 = (n) => n.toString(36).padStart(3, '0');
  const airports = Object.keys(found).map((c) => c + b36(Math.round((found[c][0] + 90) * 100)) + b36(Math.round((found[c][1] + 180) * 100))).join('');
  const str = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  const shape = (rings, step) => rings.map(encode).join(' ');
  const s = simplify(ringsOf(states), 0.025, 0.01).filter((r) => area(r) > 60), w = simplify(ringsOf(world), 0.12, 0.1).filter((r) => area(r) > 20);
  const block = [START + ' made by scripts/build_map.js; don\'t edit by hand',
    '// Outlines: Natural Earth (naturalearthdata.com). Airport positions: OurAirports (ourairports.com). Both public domain.',
    'PB.mapData = {', '  states: ' + str(shape(s)) + ',', '  world: ' + str(shape(w)) + ',', '  airports: ' + str(airports), '};', END].join('\n');
  return { block, missing, found, zones, points: [s, w].map((x) => x.reduce((n, r) => n + r.length, 0)) };
}

module.exports = { build, START, END };

if (require.main === module) {
  const html = fs.readFileSync(INDEX, 'utf8'), r = build(process.argv[2], html);
  console.log('points: states', r.points[0], 'world', r.points[1], '· airports', Object.keys(r.found).length, 'of', Object.keys(r.zones).length,
    '· without a position:', r.missing.join(' ') || 'none', '· ' + Math.round(r.block.length / 1024) + ' KB');
  if (process.argv.includes('--write')) {
    const a = html.indexOf(START), b = html.indexOf(END);
    if (a < 0 || b < 0) throw new Error('no place for the map data in index.html');
    fs.writeFileSync(INDEX, html.slice(0, a) + r.block + html.slice(b + END.length));
  }
}
