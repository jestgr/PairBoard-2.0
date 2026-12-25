'use strict';

// The FDP tables of 14 CFR Part 117, typed in here from the regulation (read 24 Dec 2026), NOT read from the app.
// Every hour of the day, at both ends of the hour, for every column.

const test = require('node:test');
const assert = require('node:assert');
const { engine, openPage, text } = require('./far117_page');

const far = engine();
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

// [first hour, last hour, hours…]
const TABLE_C = [ // class 1: 3 p, 4 p · class 2: 3 p, 4 p · class 3: 3 p, 4 p
  [0, 5, 15, 17, 14, 15.5, 13, 13.5],
  [6, 6, 16, 18.5, 15, 16.5, 14, 14.5],
  [7, 12, 17, 19, 16.5, 18, 15, 15.5],
  [13, 16, 16, 18.5, 15, 16.5, 14, 14.5],
  [17, 23, 15, 17, 14, 15.5, 13, 13.5],
];
const rowFor = (table, hour) => table.find((r) => hour >= r[0] && hour <= r[1]).slice(2);

const PAGE = { depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-24', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', rapEnabled: false, rapStartRaw: '', legs: [], latt: { blockRaw: '', taxiOutRaw: '', taxiInRaw: '' } };
const at = (hhmm) => ({ reportRaw: hhmm, reportMins: +hhmm.slice(0, 2) * 60 + +hhmm.slice(2) });

// the highlighted cells of the table window: [text, column number in the row]
function highlighted(modal) {
  const rows = modal.body.split('<tr').filter((r) => r.includes('active-cell'));
  assert.strictEqual(rows.length, 1, 'one highlighted row');
  const cells = rows[0].split('<td').slice(1).map((c) => c.slice(0, c.indexOf('</td>')));
  const on = cells.map((c, i) => [c, i]).filter(([c]) => c.includes('active-cell'));
  assert.strictEqual(on.length, 1, 'one highlighted cell');
  return { band: text('<td' + cells[0]), value: text('<td' + on[0][0]), col: on[0][1] };
}

test('Table C: all 144 cases (24 hours x 3 classes x 3 and 4 pilots), first and last minute of the hour', () => {
  const wrong = [];
  let cases = 0;
  for (let h = 0; h < 24; h++) for (const cls of [1, 2, 3]) for (const pilots of [3, 4]) {
    cases++;
    const want = rowFor(TABLE_C, h)[(cls - 1) * 2 + (pilots - 3)] * 60;
    for (const m of [0, 59]) for (const c of [cls, String(cls)]) {
      const got = far.maxFDP(h * 60 + m, 1, pilots + 'pilot', c);
      if (got !== want) wrong.push(`${hm(h * 60 + m)} class ${cls} ${pilots}p: ${hm(got)}, regulation ${hm(want)}`);
    }
  }
  assert.strictEqual(cases, 144);
  assert.deepStrictEqual(wrong, []);
});

test('Table C window: 3 and 4 pilots are shown apart and the cell that was used is highlighted', () => {
  for (const [hhmm, band] of [['0559', '0000–0559'], ['0600', '0600–0659'], ['1259', '0700–1259'], ['1300', '1300–1659'], ['1700', '1700–2359']]) {
    for (const cls of [1, 2, 3]) for (const pilots of [3, 4]) {
      const page = openPage({ ...PAGE, ...at(hhmm), crewType: pilots + 'pilot', restClass: String(cls) });
      const maxFDP = page.calc().maxFDP;
      const modal = page.openTable();
      const col = (cls - 1) * 2 + (pilots - 3) + 1;
      assert.deepStrictEqual(highlighted(modal), { band, value: hm(maxFDP), col }, `${hhmm} class ${cls} ${pilots}p`);
      const head = text(modal.body.slice(0, modal.body.indexOf('</thead>')));
      assert.match(head, /Class 1 3 pilots Class 1 4 pilots Class 2 3 pilots Class 2 4 pilots Class 3 3 pilots Class 3 4 pilots$/);
      assert.strictEqual((modal.body.match(/<tr/g) || []).length, 1 + 5, 'header row and five bands');
    }
  }
});

const TABLE_B = [ // by flight segments 1 … 7+
  [0, 3, 9, 9, 9, 9, 9, 9, 9],
  [4, 4, 10, 10, 10, 10, 9, 9, 9],
  [5, 5, 12, 12, 12, 12, 11.5, 11, 10.5],
  [6, 6, 13, 13, 12, 12, 11.5, 11, 10.5],
  [7, 11, 14, 14, 13, 13, 12.5, 12, 11.5],
  [12, 12, 13, 13, 13, 13, 12.5, 12, 11.5],
  [13, 16, 12, 12, 12, 12, 11.5, 11, 10.5],
  [17, 21, 12, 12, 11, 11, 10, 9, 9],
  [22, 22, 11, 11, 10, 10, 9, 9, 9],
  [23, 23, 10, 10, 10, 9, 9, 9, 9],
];

test('Table B: all 168 cases (24 hours x 1 to 7 segments), first and last minute of the hour; 8+ segments = 7', () => {
  const wrong = [];
  let cases = 0;
  for (let h = 0; h < 24; h++) for (let segs = 1; segs <= 10; segs++) {
    if (segs <= 7) cases++;
    const want = rowFor(TABLE_B, h)[Math.min(segs, 7) - 1] * 60;
    for (const m of [0, 59]) {
      const got = far.maxFDP(h * 60 + m, segs, '2pilot', '1');
      if (got !== want) wrong.push(`${hm(h * 60 + m)} ${segs} segs: ${hm(got)}, regulation ${hm(want)}`);
    }
  }
  assert.strictEqual(cases, 168);
  assert.deepStrictEqual(wrong, []);
});

test('Table B window: the cell that was used is highlighted', () => {
  for (const [hhmm, band] of [['0359', '0000–0359'], ['0400', '0400–0459'], ['1200', '1200–1259'], ['1659', '1300–1659'], ['1700', '1700–2159'], ['2300', '2300–2359']]) {
    for (let segs = 1; segs <= 8; segs++) {
      const page = openPage({ ...PAGE, ...at(hhmm), segments: segs });
      const maxFDP = page.calc().maxFDP;
      assert.deepStrictEqual(highlighted(page.openTable()), { band, value: hm(maxFDP), col: Math.min(segs, 7) }, `${hhmm} ${segs} segs`);
    }
  }
});
