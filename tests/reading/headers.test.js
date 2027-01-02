'use strict';

// Real reading of drawn duty screens: white headers on blue, light and dark, three widths. Every flight is a leg, with its
// airports. Needs a Chromium (see reading_page.js); without one only the picture preparation itself is tested.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chrome, readAll, flights, days } = require('./reading_page');

const DARK = { page: '#000', box: '#1c1c1e', text: '#eee' };
const skip = chrome() ? false : 'no Chromium here (PB_CHROME)';
const hm = (m) => (m == null ? '-' : String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0'));
const asDrawn = (c) => c.flights.map((f) => [f.dep, f.arr, f.depAt, f.arrAt, 85].join(' '));
const asRead = (r) => r.state.legs.map((l) => [l.depApt, l.arrApt, hm(l.depLocal), hm(l.arrLocal), l.blockMins].join(' '));

for (const n of [2, 3, 5]) {
  test(n + ' flights, white on blue, light and dark, 720 / 1080 / 1440 wide: all read', { skip }, async () => {
    const cases = [720, 1080, 1440].flatMap((w) => [{ name: w + ' light', w, flights: flights(n, n + w / 360) }, { name: w + ' dark', w, flights: flights(n, n + w / 360), ...DARK }]);
    (await readAll(cases)).forEach((r, i) => {
      assert.ok(!r.error, r.error);
      assert.deepStrictEqual(asRead(r), asDrawn(cases[i]), r.name + '\n' + r.text);
      assert.strictEqual(r.state.segments, n);
      assert.strictEqual(r.looks.length, 1, 'read once');
    });
  });
}

test('other headers and pictures: no logo, other colours, a light header, JPEG, a tablet, eight flights', { skip }, async () => {
  const cases = [
    { name: 'no icon, no logo', flights: flights(3), icon: false, logo: false },
    { name: 'green', flights: flights(3, 1), header: '#2e7d32' }, { name: 'bright blue', flights: flights(3, 1), header: '#2f80ed' },
    { name: 'light header', flights: flights(3, 1), header: '#dfe7f2', headText: '#111' }, { name: 'JPEG', flights: flights(3), type: 'image/jpeg' },
    { name: 'tablet', w: 2048, flights: flights(4) }, { name: 'eight', flights: flights(8) },
    { name: 'header ends past the middle', flights: flights(3), right: 500, logo: false },
  ];
  (await readAll(cases)).forEach((r, i) => assert.deepStrictEqual(r.error || asRead(r), asDrawn(cases[i]), r.name + '\n' + r.text));
});

test('a header cut in half: its flight still counts, and the page says so', { skip }, async () => {
  const [r] = await readAll([{ name: 'cut', flights: flights(3), cropTop: 60 }]);
  assert.ok(!r.error, r.error);
  assert.deepStrictEqual([r.state.legs.length, r.state.segments, hm(r.state.legs[0].depLocal)], [3, 3, '0640']);
  assert.match(r.card, /1 flight without its header: add its airports\./);
});

test('Res Coverage and Rotation: a dark screenshot is read too', { skip }, async () => {
  const days = Array.from({ length: 14 }, (_, d) => [String(d + 1).padStart(2, '0') + 'JAN', String(5 + d * 7 % 23), String(3 + d * 11 % 31)]);
  const words = ['CHECK IN AT 10.16', '1901 JFK 1130 MIA.1432', '1903 ATL 2010 SAV.2107', '1905 ATL 1810 JFK.2024'];
  const [cov, rot] = await readAll([
    { name: 'coverage', where: 'coverage', size: 29, cols: [40, 350, 640], page: '#1c1c1e', text: '#ddd', rows: [{ cells: ['Date', 'Reqd', 'Avail'], band: '#2a4a7a', text: '#fff' }, ...days.map((c) => ({ cells: c }))] },
    { name: 'rotation', where: 'rotation', size: 30, font: 'DejaVu Sans Mono', page: '#000', text: '#eee', rows: words.map((t) => ({ cells: [t] })) },
  ]);
  const read = days.filter((d) => new RegExp(d.join('[|\\s]+') + '\\b').test(cov.text));
  assert.ok(read.length >= 13, read.length + ' of 14 days\n' + cov.text);
  for (const t of ['JFK', '1130', 'ATL', '2010']) assert.ok(rot.text.includes(t), t + '\n' + rot.text);
});

for (const legs of [[1, 2], [2, 1, 3], [1, 1, 2, 2]]) {
  test(legs.length + ' days in one picture: each is a duty of its own, with its report; the number in the bottom bar is nowhere', { skip }, async () => {
    const cases = [720, 1080, 1440].flatMap((w) => [{ name: w + ' light', w }, { name: w + ' dark', w, ...DARK }]).map((c) => ({ ...c, ...days(legs), bar: 'PPR: 001234567' }));
    (await readAll(cases)).forEach((r, i) => {
      const why = r.name + '\n' + r.text;
      assert.ok(!r.error, r.error);
      assert.strictEqual(r.duties.length, legs.length, why);
      assert.doesNotMatch(r.results, /Max FDP/, 'no limit before the choice');
      assert.deepStrictEqual(r.picked.map((p) => ({ report: p.state.reportRaw, date: p.state.dutyDate, legs: asRead(p) })), cases[i].duties, why);
      r.picked.forEach((p, k) => { assert.strictEqual(p.state.segments, legs[k]); assert.match(p.results, /Max FDP/); });
      assert.match(r.looks[0].text, /1234567/, 'the reader saw it');
      assert.doesNotMatch(r.text + r.shown, /1234567|555-010/);
    });
  });
}

test('Rotation: the employee number in a screenshot isn\'t shown', { skip }, async () => {
  const words = ['CHECK IN AT 10.16', '1901 JFK 1130 MIA.1432', '1903 ATL 2010 SAV.2107', 'PPR: 001234567'];
  const [r] = await readAll([{ name: 'rotation', where: 'rotation', size: 30, font: 'DejaVu Sans Mono', rows: words.map((t) => ({ cells: [t] })) }]);
  assert.match(r.looks[0].text, /1234567/);
  assert.doesNotMatch(r.shown, /1234567/);
});

// ── The preparation alone ──
const html = fs.readFileSync(process.env.PB_HTML || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
function prepare(w, h, paint) {
  const a = html.indexOf('/* PB.readablePicture: start */'), box = { PB: {} };
  assert.ok(a > 0);
  vm.runInNewContext(html.slice(a, html.indexOf('/* PB.readablePicture: end */')), box);
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = paint(x, y); px.set([c[0], c[1], c[2], 255], (y * w + x) * 4); }
  const before = px.slice();
  return { done: box.PB.darkOnWhite(px, w, h), same: () => assert.deepStrictEqual(px, before), at: (x, y) => px[(y * w + x) * 4] };
}
const BLUE = [18, 48, 95], WHITE = [255, 255, 255], BLACK = [17, 17, 17];

test('a light picture is left as it is', () => {
  const p = prepare(400, 300, (x, y) => (y % 40 > 12 && y % 40 < 30 && x % 9 < 3 ? BLACK : WHITE));
  assert.strictEqual(p.done, false);
  p.same();
});

test('a blue header: dark letters on white, the icon is gone; the light lines below stay', () => {
  const letter = (x, y) => x > 150 && x < 300 && x % 12 < 5 && y > 40 && y < 62, icon = (x, y) => (x - 60) ** 2 + (y - 50) ** 2 < 33 ** 2;
  const p = prepare(400, 300, (x, y) => (y >= 10 && y < 90 ? (letter(x, y) || icon(x, y) ? WHITE : BLUE) : y > 150 && y < 165 && x % 9 < 3 ? BLACK : WHITE));
  assert.strictEqual(p.done, true);
  assert.ok(p.at(157, 50) < 60 && p.at(165, 50) > 240, 'letters');
  assert.ok(p.at(60, 50) > 240, 'icon');
  assert.ok(p.at(1, 155) < 60 && p.at(5, 155) > 240, 'lines below');
});

test('dark mode: all of it turned round, several lines are no header and lose nothing', () => {
  const ink = (x, y) => y % 30 > 8 && y % 30 < 22 && x % 9 < 3, p = prepare(400, 90, (x, y) => (ink(x, y) ? [230, 230, 230] : [20, 20, 22]));
  for (const y of [15, 45, 75]) assert.ok(p.at(1, y) < 60 && p.at(5, y) > 240, 'line ' + y);
});
