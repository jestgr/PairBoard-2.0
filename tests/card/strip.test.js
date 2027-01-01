'use strict';

// The trip strip on the card: positions, warnings, dates, carry-out, holidays (as the Android app's TripFaceTest), and
// that no two labels ever touch.

const test = require('node:test');
const assert = require('node:assert');
const { load, plain, trip, day, leg } = require('./card_page.js');

const c = load();
const END = new Date(2026, 11, 31), OCC = ['2026-12-23', '2026-12-30'], LEFT = new Set(['2026-12-23']);
const face = (p = trip(), o = {}) => plain(c.tripFace(p, o.occ || OCC, o.left || LEFT, o.end === undefined ? END : o.end, o.rest));

test('duty days stand where the printed times put them', () => {
  const d = plain(c.faceDuties(trip()));
  assert.deepStrictEqual([d[0].start, d[0].end], [17, 21.5]);          // printed check-in; last landing + 30 min
  assert.strictEqual(d[1].start, 33.5);                                // 21:30 + 12:00 rest
  assert.strictEqual(d[1].startText, '09:00');                         // the label: 1 h before the 10:00 flight
  assert.deepStrictEqual(d[1].legs, ['flown', 'dh']);
  assert.deepStrictEqual(d.map((x) => x.warn), [null, 'near', 'near']);
  assert.match(d[1].warnText, /FAR duty 11:40 \/ 12:00 — within 30 min/);
});

test('over a max is said; a max of 0 or none is no warning', () => {
  const w = (o) => plain(c.faceWarn(day('X', [leg('A', '0600', 'B', '0800', '2.00')], o)));
  assert.strictEqual(w({ dayBlock: '9.10', minRest: '9.00' }).warn, 'over');
  assert.match(w({ dayBlock: '9.10', minRest: '9.00' }).text, /over the max/);
  assert.strictEqual(w({ dayBlock: '9.00', minRest: '9.00' }).warn, 'near');
  assert.strictEqual(w({ dayBlock: '8.29', minRest: '9.00' }).warn, null);
  assert.strictEqual(w({ dayBlock: '9.10', minRest: '0.00' }).warn, null);
  assert.strictEqual(w({ dayBlock: '9.10' }).warn, null);
});

test('layovers, short rest, hotel in another city', () => {
  const f = face();
  assert.deepStrictEqual(f.layovers.map((l) => [l.city, l.short, l.mismatch]), [['XXA', false, false], ['XXC', true, true]]);
  assert.deepStrictEqual([f.from, f.to, f.release], ['BAS', 'BAS', '09:30']);
  assert.strictEqual(face(trip(), { rest: 600 }).layovers[1].short, false);       // 10:30 is not under 10:00
});

test('dates: left out, carry-out, where the period ends and what is before it', () => {
  const f = face();
  assert.deepStrictEqual(f.dates.map((d) => [d.date, d.excluded, d.after]), [[OCC[0], true, 0], [OCC[1], false, 1]]);
  assert.strictEqual(f.line, 48);
  assert.deepStrictEqual(f.part, { credit: 7 * 60, tafb: 31 * 60 });
  assert.strictEqual(face(trip(), { end: null }).line, null);
});

test('credit before the end of the period goes by the date where the duty leaves, as in the simulated month', () => {
  // the second duty leaves at 22:45 on the west coast on the last day: 01:45 of the next one at base
  const p = trip(); p.tripDays[1].legs = [leg('XXA', '2245', 'XXB', '0645', '5.00')]; p.tripDays[0].restTime = '26.45';
  p.tripDays.forEach((d, i) => { d.offset = i; });
  assert.strictEqual(face(p).part.credit, 7 * 60);
  p.tripDays[1].offset = 2;                                            // leaves on the 1st: no more of it in the period
  assert.strictEqual(face(p).part.credit, 3 * 60);
});

test('periods with two 30ths or a start in the month before', () => {
  for (const [a, b] of [['2026-12-01', '2026-12-31'], ['2026-11-30', '2026-12-30'], ['2026-12-31', '2027-01-30']]) {
    const all = [];
    for (let k = 0; !all.length || all[all.length - 1] < b; k++) all.push(c.dateToKey(c.occurrenceDate(a, k)));
    const f = face(trip(), { occ: all, left: new Set([a]), end: c.occurrenceDate(b, 0) });
    assert.deepStrictEqual(f.dates.filter((d) => d.after).map((d) => d.after), [1, 2], a);
    assert.deepStrictEqual(f.dates.filter((d) => d.after).map((d) => d.date), all.slice(-2), a);
  }
  const chips = (occ) => c.faceDatesHtml(c.tripFace(trip({ days: 1 }), occ, null, null), 'MO', '').replace(/<sup>.*?<\/sup>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.strictEqual(chips(['2026-11-30', '2026-12-07', '2026-12-30']), 'Mo Nov 30 Dec 7 30');
  assert.strictEqual(chips(['2026-12-07', '2026-12-14']), 'Mo Dec 7 14');
  assert.strictEqual(chips(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']), 'Mo Dec 7 9 +2');
});

test('holidays: on their trip day, only for dates not left out', () => {
  const f = face();                                                   // 23 Dec (left out) + 2 = Christmas; 30 Dec + 2 = New Year's
  assert.deepStrictEqual(f.dates.map((d) => d.holidays.map((h) => h.name + h.day)), [['Christmas Eve1', 'Christmas2'], ["New Year's Eve1", "New Year's2"]]);
  assert.deepStrictEqual(Object.keys(f.holidays), ['1', '2']);
  assert.match(c.faceHolidayTip(f.holidays[2]), /^Holiday: New Year's \(Jan 1\), holiday pay — on day 3 when you start Dec 30$/);
});

test('a day without legs or times: no strip, the card stays as it was', () => {
  assert.strictEqual(c.faceDuties(trip({ tripDays: [day('A', [])] })), null);
  assert.strictEqual(c.faceDuties(trip({ tripDays: [day('A', [leg('A', '', 'B', '', '1.00')])] })), null);
  assert.strictEqual(c.faceDuties(trip({ tripDays: [] })), null);
});

test('a tap says what is there; the keyboard and a screen reader get everything', () => {
  const f = c.tripFace(trip(), OCC, LEFT, END), at = (h) => c.faceTipAt(f, h, 0.5, 1);
  assert.match(at(18), /^Day A · report 17:00 · 1 leg · block 3:00$/);
  assert.match(at(25), /^Layover XXA · rest 12:00\nHotel: Hotel Xxa\nHoliday: New Year's Eve \(Dec 31\), holiday pay — on day 2 when you start Dec 30$/);
  assert.match(at(35), /1 deadhead.*\n⚠ FAR duty/);
  assert.match(at(45), /^Layover XXC · rest 10:30 \(short: under 12:00\)[^]*⌂ The last flight lands at XXC/);
  assert.match(at(48), /The bid period ends here \(for the Dec 30 start\)[^]*flies in Jan\.\nIn Dec: credit 7:00, time away 31:00/);
  const all = c.faceAllTips(f);
  for (const w of ['Report at BAS 17:00', 'Day A', 'Layover XXA', 'Day C', 'Release at BAS 09:30', 'New Year']) assert.ok(all.includes(w), w);
});

test('labels never touch, at any width, also on a long trip with one-letter gaps', () => {
  const long = trip({ days: 7, tripDays: Array.from({ length: 7 }, (_, i) => day('ABCDEFG'[i],
    [leg('AAA', '0600', 'BBB', '0700', '1.00'), leg('BBB', '0800', 'CCC', '0900', '1.00')], { layoverCity: i < 6 ? 'CCC' : null, restTime: i < 6 ? '10.30' : null, arrLayoverMismatch: true })) });
  for (const p of [trip(), long]) for (let w = 200; w <= 900; w += 7) {
    const out = c.faceHtml(c.tripFace(p, OCC, LEFT, END), w, 0.6);
    for (const [row, size] of [['tf-times', 10], ['tf-cities', 11]]) {
      const part = out.split('class="tf-row ' + row)[1].split('</div>')[0];
      const boxes = [...part.matchAll(/<span style="left:([\d.]+)px;top:(\d+)px">(.*?)(?=<span style="left|$)/g)].map((m) => {
        const t = m[3].replace(/<[^>]+>/g, ''); return { x: +m[1], y: +m[2], w: t.length * 0.6 * size, t };
      });
      assert.ok(boxes.length >= 2, row);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        assert.ok(a.y !== b.y || a.x + a.w <= b.x + 0.2 || b.x + b.w <= a.x + 0.2, `${w}px ${row}: ${a.t} and ${b.t}`);
      }));
      boxes.forEach((a) => assert.ok(a.x >= 0 && a.x + a.w <= w + 0.2, `${w}px ${a.t} runs off`));
    }
  }
});

test('text from the package is escaped', () => {
  const p = trip(); p.tripDays[0].layoverCity = '<i>'; p.tripDays[0].legs[0].depCity = '"><b>';
  const out = c.faceHtml(c.tripFace(p, OCC, LEFT, END), 360, 0.6);
  assert.ok(!out.includes('<i><') && !out.includes('"><b>"') && out.includes('&lt;i&gt;'));
});
