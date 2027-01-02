'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./rotation_page.js');
const { BAR, FLOWN, FULL_A, FULL_AB, PLANNED, TIME } = require('./trips.js');

const c = load();
const facts = (r) => plain({ number: r.number, start: r.start, base: r.base, equipment: r.equipment, position: r.position, report: r.report, revised: r.revised,
  totals: r.totals, tafb: r.tafb, complete: r.complete, unknown: r.unknown,
  days: r.days.map((d) => [d.date, d.report, d.bl, d.fdp, d.layover, d.legs.map((l) => [l.flt, l.dh, l.dep, l.depT, l.arr, l.arrT, l.blk, l.mu, l.turn, l.starDep, l.starArr])]) });
const clean = facts(c.one(FLOWN));
const bad = (r) => plain(r.checks.filter((x) => x.state === 'bad').map((x) => x.text));

test('the clean text: everything read, every sum fits', () => {
  const r = c.one(FLOWN);
  assert.deepStrictEqual(bad(r), []);
  assert.strictEqual(r.complete, true);
  assert.deepStrictEqual([clean.number, clean.start, clean.base, clean.equipment, clean.position, clean.report], ['9001', '2026-12-01', 'NYC', '73N', 'A', 616]);
  assert.deepStrictEqual(clean.days[0][5][0], ['1901', false, 'JFK', 690, 'MIA', 872, 182, 14, 71, false, true]);
  assert.deepStrictEqual(clean.days[0][5][1].slice(0, 2), ['1902', true]);
  assert.strictEqual(clean.days[0][5][1][9], true, 'the star before MIA is kept');
  assert.deepStrictEqual(clean.days[1].slice(0, 2), ['2026-12-02', 815], 'the report line above belongs to day 2');
  assert.deepStrictEqual(clean.days[0][4], { city: 'SAV', rest: 958, hotel: 'HOTEL NAME' });
  assert.strictEqual(clean.revised, true);
});

test('totals are minutes, never decimal numbers', () => {
  assert.strictEqual(clean.totals.regular.TL, 630);
  assert.strictEqual(clean.totals.trip.EDP, 93);
  assert.strictEqual(clean.tafb.ex, 34 * 60 + 38);
  assert.strictEqual(c.RC.hm(945), '15:45');
});

const MENU = Array.from({ length: 15 }, (_, i) => ['Home', 'My schedule', 'Pilot Rotation Search', 'Bids', 'Log out', 'Help'][i % 6] + ' ' + i).join('\n');
const variants = {
  'as pasted: first line without its leading spaces, spaces at the line ends': FLOWN.trimStart().replace(/\n/g, '   \n'),
  'spaces squeezed to one': FLOWN.replace(/ +/g, ' '),
  'Windows line ends': FLOWN.replace(/\n/g, '\r\n'),
  'first line keeps its leading spaces': FLOWN,
  '15 lines of menu text above': MENU + '\n' + FLOWN,
  'menu above, page below': MENU + '\n' + FLOWN + '\nPrivacy\nContact us 2026\nSAMPLE, PAT',
  'non-breaking spaces': FLOWN.replace(/ /g, '\u00a0'),
  'narrow and zero-width spaces, tabs': FLOWN.replace(/ {4}/g, '\t').replace(/ {2}/g, '\u202f\u200b '),
  'blank line after every line': FLOWN.replace(/\n/g, '\n\n'),
  'green bar above': BAR + '\n' + FLOWN,
};
for (const [name, text] of Object.entries(variants)) {
  test('pasted, ' + name + ': same result', () => assert.deepStrictEqual(facts(c.one(text)), clean));
}

test('pasted on one line, or legs joined: refused, never shown as a trip', () => {
  assert.match(c.read(FLOWN.replace(/\s*\n\s*/g, ' ')).error, /line ends are missing/);
  assert.match(c.read(FLOWN.replace(/\n\s+1903/, '  1903')).error, /line ends are missing/);
  assert.match(c.read('nothing here').error, /No rotation/);
});

test('two rotations in one paste: both are offered; the same one twice is one', () => {
  const two = c.read(FLOWN + '\n\n' + FLOWN.replace('9001 ', 'A123 ').replace('DEC01 ', 'DEC01 '));
  assert.deepStrictEqual(plain(two.rotations.map((r) => [r.number, r.days.length, r.complete])), [['9001', 2, true], ['A123', 2, true]]);
  assert.strictEqual(c.read(FLOWN + '\n' + FLOWN).rotations.length, 1);
});

test('names and employee numbers are not in what can be shown or copied', () => {
  for (const text of [FLOWN, FLOWN + '\nSAMPLE, PAT B', 'SAMPLE, PAT B  0999991\n' + FLOWN, FLOWN.replace(/ +/g, ' ')]) {
    const r = c.one(text), all = JSON.stringify(r);
    for (const word of ['SAMPLE', 'EXAMPLE', 'PAT', 'KIM', '99999', '555123']) assert.ok(!all.includes(word), word);
  }
});

test('the rotation number is a text of 4 characters', () => {
  assert.strictEqual(c.one(FLOWN.replace('9001 ', '0312 ')).number, '0312');
  assert.strictEqual(c.one(FLOWN.replace('9001 ', 'A123 ')).number, 'A123');
  for (const wrong of ['901 ', '90011 ', '9O01 ']) {
    const r = c.one(FLOWN.replace('9001 ', wrong));
    assert.strictEqual(r.number, null, wrong);
    assert.strictEqual(r.complete, false);
  }
});

test('the year is the one nearest to today', () => {
  const jan = FLOWN.replace(/DEC01/, 'JAN01').replace(/01DEC/, '01JAN');
  assert.strictEqual(c.one(jan).start, '2027-01-01');                                      // read on 28 Dec 2026
  assert.strictEqual(c.one(FLOWN, { today: new Date(2027, 0, 9) }).start, '2026-12-01');
});

test('a trip over the end of the month: DEC 31, then JAN 1', () => {
  const text = FLOWN.replace(/DEC01/, 'DEC31').replace('  1  1901', ' 31  1901').replace('  2  1904', '  1  1904').replace(/1335\/02/g, '1335/01');
  const r = c.one(text);
  assert.deepStrictEqual(plain(r.days.map((d) => d.date)), ['2026-12-31', '2027-01-01']);
  assert.deepStrictEqual(bad(r), []);
});

test('an unsure date is asked, never guessed', () => {
  const typo = c.one(FLOWN.replace('DEC01', 'DECX1'));                                     // only a letter O is taken for a digit in pasted text
  assert.deepStrictEqual([typo.start, typo.complete], [null, false]);
  assert.strictEqual(c.one(BAR.replace('01DEC', '07DEC') + '\n' + FLOWN).start, null);     // two sources disagree
  assert.strictEqual(c.one(FLOWN.replace('DEC01', 'DEC11')).start, null);                  // the first leg is on day 1
  assert.strictEqual(c.one(FLOWN.replace('EFFECTIVE DEC01', '')).start, null);
  const fixed = c.RC.setStart(typo, '2026-12-01');
  assert.deepStrictEqual([fixed.days[1].date, fixed.complete], ['2026-12-02', true]);
});

test('screenshot: typical mistakes are repaired, only where nothing else can stand', () => {
  const ocr = FLOWN.replace('DEC01', 'DECO1').replace('MIA.1432', 'M1A.1432').replace(/SAV 1420/, 'SAV 142O').replace('9001 ', '9OO1 ').replace('10.51/', '1O.51/').replace('0.38TBMU', 'O.38TBMU');
  for (const text of [ocr, BAR + '\n' + ocr]) {
    const r = c.one(text, { ocr: true });
    assert.deepStrictEqual(facts(r), clean);
    assert.ok(r.repairs.includes('M1A → MIA'));
  }
  const bos = FLOWN.replace(/JFK/g, 'B0S');
  assert.strictEqual(c.one(bos, { ocr: true }).days[0].legs[0].dep, 'BOS');
  assert.strictEqual(c.one(FLOWN.replace(/MIA/g, '1AH'), { ocr: true }).days[0].legs[0].arr, 'IAH');
  assert.strictEqual(c.one(FLOWN.replace(/MIA/g, '1AX'), { ocr: true }).days[0].legs[0].arr, 'LAX');
  assert.strictEqual(c.one(FLOWN.replace('D1902', '01902'), { ocr: true }).days[0].legs[1].dh, true);
});

test('screenshot: the green bar is the second source for number and date', () => {
  const r = c.one(BAR + '\n' + FLOWN.replace('EFFECTIVE DEC01', 'EFFECTIVE D3C@1').replace('9001 ', '90 01x '), { ocr: true });
  assert.deepStrictEqual([r.number, r.start], ['9001', '2026-12-01']);
  assert.strictEqual(c.one(BAR.replace('9001', '9007') + '\n' + FLOWN, { ocr: true }).number, null);
});

test('screenshot: a stray mark in the header line does not lose the base', () => {
  assert.strictEqual(c.one(FLOWN.replace('NYC   PILOT', 'NYC ~ PILOT'), { ocr: true }).base, 'NYC');
});

test('one wrong digit anywhere in the legs is found', () => {
  const lines = FLOWN.split('\n');
  let n = 0;
  lines.forEach((l, i) => {
    if (!/ [A-Z]{3} \d{4} [A-Z]{3}\.\d{4}/.test(l)) return;
    for (const m of l.matchAll(/\d{4}(?= [A-Z]{3}\.)|(?<=\.)\d{4}|\d\.\d\d/g)) {
      for (let k = 0; k < m[0].length; k++) {
        if (m[0][k] === '.') continue;
        const wrong = m[0].slice(0, k) + ((+m[0][k] + 1) % 10) + m[0].slice(k + 1);
        const text = lines.map((x, j) => (j === i ? l.slice(0, m.index) + wrong + l.slice(m.index + m[0].length) : x)).join('\n');
        assert.strictEqual(c.one(text, { ocr: true }).complete, false, l.trim() + ': ' + m[0] + ' → ' + wrong);
        n++;
      }
    }
  });
  assert.ok(n >= 60, n + ' cases');
});

test('a missing line is found', () => {
  const lines = FLOWN.split('\n');
  for (const cut of ['1901  JFK', 'D1902', '1903  ATL', 'SAV  15.58', '3.59BL', '1904  SAV', '1905  ATL', 'REGULAR', 'TAFB', 'ACTUAL REPORT TIME 1016.x|FDP/SKD MAX']) {
    const i = lines.findIndex((l) => new RegExp(cut.replace(/\./g, '\\.')).test(l));
    assert.ok(i >= 0, cut);
    assert.strictEqual(c.one(lines.filter((_, j) => j !== i).join('\n'), { ocr: true }).complete, false, cut);
  }
});

test('a line that is not understood is shown', () => {
  const r = c.one(FLOWN.replace('SAV  15.58', '  7x7~ ???\nSAV  15.58'));
  assert.deepStrictEqual(plain(r.unknown), ['7X7~ ???']);
  assert.strictEqual(r.complete, false);
});

test('M/U or TURN alone: the gap to the next leg tells which', () => {
  const r = c.one(FLOWN.replace('3.02 0.14  1.11', '3.02       1.11').replace(/0\.38TBMU/g, '0.24TBMU'));
  assert.deepStrictEqual([r.days[0].legs[0].mu, r.days[0].legs[0].turn, r.complete], [null, 71, true]);
});

test('POS-AB: the second duty line does not replace the first', () => {
  const two = FLOWN.replace('POS-A ', 'POS-AB').replace(/( +PWA .*)10\.51(.*)\n(.*)/, '$110.51$2\n$3\n$110.51/11.00/14.00\n   B- LAST ACCLIMATED CITY-JFK  REST CLASS-   13.44/13.44/ 9.00');
  const r = c.one(two);
  assert.deepStrictEqual([r.position, r.days[0].fdp, r.complete], ['AB', 651, true]);
});

test('screenshot: a flight number of 5 digits, or a last arrival that is not the layover city, is found', () => {
  assert.match(bad(c.one(FLOWN.replace('1904  SAV', '19064 SAV'), { ocr: true })).join(), /more than 4 digits/);
  assert.match(bad(c.one(FLOWN.replace('SAV.2107', 'JAX.2107'), { ocr: true })).join(), /arrives at JAX, the layover is in SAV/);
  const twin = FLOWN.replace('SAV.2107', 'FLL.2107').replace('SAV  15.58', 'MIA  15.58').replace('SAV 1420', 'MIA 1420');
  assert.deepStrictEqual(bad(c.one(twin, { ocr: true })), []);                             // Miami and Fort Lauderdale: one layover city
});

const asOcr = (s) => s.replace('DEC01', 'DECO1').replace('MIA.1432', 'M1A.1432').replace('9001 ', '9OO1 ').replace('0.38TBMU', 'O.38TBMU').replace('34.38EX', '34.38EX ').replace(/ {3,}/g, '  ');
for (const [name, text, seat] of [['one seat', FULL_A, 'A'], ['POS-AB, NR line', FULL_AB, 'AB']]) {
  const forms = { pasted: [text], 'pasted, spaces squeezed': [text.replace(/ +/g, ' ')], 'pasted under a menu': [MENU + '\n' + text], 'as OCR text': [asOcr(text), { ocr: true }], 'as OCR text, green bar': [BAR + '\n' + asOcr(text), { ocr: true }] };
  for (const [form, args] of Object.entries(forms)) {
    test(`the whole page, ${name}, ${form}: read completely`, () => {
      const r = c.one(...args);
      assert.deepStrictEqual(plain([bad(r), r.unknown, r.complete]), [[], [], true]);
      assert.deepStrictEqual(plain([r.number, r.position, r.start, r.revised, r.tafb, r.totals.trip.EDP, r.totals.trip.SIT]), ['9001', seat, '2026-12-01', true, { cr: 2091, ex: 2078 }, 93, 20]);
      const res = c.against(args[0], PLANNED, args[1]);
      assert.strictEqual(res.revised, true);
      assert.deepStrictEqual(plain(res.totals.filter((t) => /EDP|SIT/.test(t.key)).map((t) => [t.p, t.f, t.diff])), [[20, 20, 0], [93, 93, 0]]);
      assert.ok(!/SAMPLE|EXAMPLE|99999|555|HOTEL LIST|COMPLETED|738A|GT300/.test(JSON.stringify([r, res])), 'no names, phone numbers or experience');
    });
  }
}

test('only a real header starts a rotation', () => {
  assert.strictEqual(c.read(FULL_A + '\n' + FULL_AB.replace('9001 ', 'A123 ')).rotations.length, 2);
  assert.strictEqual(c.one(FULL_A.replace('ROT GUAR', 'R0T CUAR'), { ocr: true }).totals.trip.EDP, 93);
  assert.strictEqual(c.one(FULL_AB.replace('POS-AB', 'P0OS-AB'), { ocr: true }).number, '9001');           // as real OCR gave it
  assert.strictEqual(c.one(FULL_A.replace(/9001 +POS/, '9001POS'), { ocr: true }).number, '9001');
  const cut = c.one(FULL_A.split('\n').slice(1).join('\n'));                                 // the PILOT line cut off: the number line starts it
  assert.deepStrictEqual([cut.number, cut.complete], ['9001', true]);
});

test('TBMU is without the deadheads, TDMU is theirs', () => {
  assert.strictEqual(c.one(FULL_A.replace(/0\.38TBMU/g, '0.46TBMU')).complete, false);
  assert.strictEqual(c.one(FULL_A.replace(/0\.08TDMU/g, '0.00TDMU')).complete, false);
});

test("a crew member's experience line: accepted wherever it stands, never shown", () => {
  const forms = [TIME, TIME.replace(/ +/g, ' '), '\n' + TIME.trim().replace(' 738A', '\n738A'), TIME.replace('300 738A', 'LT 50 738A').replace('738B-GT300', '738B-LT100')];
  const ocr = [TIME.replace('TIME FOR ROTS', 'T1ME F0R R0TS').replace(/GT300/g, '6T3OO'), TIME.replace('TIME FOR ROTS COMPLETED:', 'TlME F0R'), TIME.replace('PIC-GT300', 'P1C -GT300')];
  const lines = FULL_A.split('\n').filter((l) => !TIME.includes(l));
  for (const [list, o] of [[forms, {}], [forms.concat(ocr), { ocr: true }]]) {
    const without = plain(c.one(lines.join('\n'), o));
    for (const form of list) {
      for (let i = 1; i <= lines.length; i++) {
        const r = c.one(lines.slice(0, i).join('\n') + form + '\n' + lines.slice(i).join('\n'), o), at = form.trim() + ' after ' + lines[i - 1];
        assert.deepStrictEqual(plain([bad(r), r.unknown, r.complete]), [[], [], true], at);
        assert.deepStrictEqual(plain(r), without, at);                                       // nothing of it left, not even in the text
      }
    }
  }
});

test('pasted text: a letter O is a zero where a date\'s digit must be', () => {
  const c = load(), whole = (t) => { const r = plain(c.one(t)); return { start: r.start, number: r.number, complete: r.complete, days: r.days.map((d) => [d.num, d.date, d.report, d.legs.map((x) => [x.flt, x.dh, x.dep, x.depT, x.arr, x.arrT, x.blk])]) }; };
  const right = whole(FLOWN);
  assert.strictEqual(right.start, '2026-12-01');
  for (const [a, b] of [['DEC01 ', 'DECO1 '], ['|01DEC', '|O1DEC'], ['1335/02     ACTUAL REPORT TIME 1335/02', '1335/O2     ACTUAL REPORT TIME 1335/O2'], ['\n  1  1901', '\n O1  1901'], ['\n  2  1904', '\n O2  1904']])
    assert.deepStrictEqual(whole(FLOWN.replace(a, b)), right, b);
  assert.deepStrictEqual(whole(FLOWN.replace('DEC01 ', 'DECO1 ').replace('|01DEC', '|O1DEC')), right);
  assert.ok(c.one(FLOWN.replace('DEC01 ', 'DECO1 ')).repairs.includes('DECO1 → DEC01'));
});

test('an O elsewhere is left alone: rotation number, flight number, airport; and a day that doesn\'t follow', () => {
  const c = load();
  const o = c.one(FLOWN.replace(/JFK/g, 'ORD').replace('  1904  SAV', '  19O4  SAV'));
  assert.strictEqual(o.days[0].legs[0].dep, 'ORD');
  assert.strictEqual(o.days[1].legs[0].flt, '19O4');
  assert.notStrictEqual(c.one(FLOWN.replace('9001     POS-A', '9OO1     POS-A').replace(/^OSS.*/, '')).number, '9001');
  assert.notStrictEqual((c.one(FLOWN.replace('\n  2  1904', '\n O9  1904')).days[1] || {}).num, 9);
});

test('the line with the employee number ("PPR: …") is nowhere in what was read, and changes nothing', () => {
  const L = FLOWN.split('\n');
  for (let at = 1; at <= L.length; at++) for (const ocr of [false, true]) {
    const r = c.one(L.slice(0, at).concat('PPR: 001234567 TESTER', L.slice(at)).join('\n'), { ocr });
    assert.doesNotMatch(JSON.stringify(r), /1234567|TESTER/, 'line ' + at);
    assert.deepStrictEqual(facts(r), facts(c.one(FLOWN, { ocr })), 'line ' + at);
  }
});
