'use strict';

// A screenshot or pasted text with several days of a trip: one duty per day, each with its own report and date, and the pilot
// picks. Two days joined, or one cut in two, give a wrong limit. Made-up trips, in the layout of the crew app.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const pasted = (t) => { const p = openPage(null, NOW); p.paste(t); return p; };
const pick = (p, k) => { p.el('f117-duty-' + k).fire('click'); return p; };
const fill = (p, id, v) => { const e = p.el(id); e.value = v; e.fire('input'); e.fire('change'); e.fire('blur'); };
const hm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + String(m % 60).padStart(2, '0');
const dur = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(2);

// days: [{ d: 10 (Dec), rpt: '0540', legs: [['SLC', 'PHX', '0640', '1020', +1 lands the day after], …] }]
// o.head: the trip's head (default yes); o.end: 'layover' | 'release' | null below the last day
function trip(days, o = {}) {
  const out = ['7:15 al il @D', '< DECEMBER'], all = [];
  if (o.head !== false) out.push(days[0].d + 'Dec NYC 9500 Apr Rpt-', days.length + ' Days Credit- 14:20', 'Rpt- ' + days[0].rpt + ' ' + days[0].d + 'DEC TAFB- 49:30 7', 'Rls- 1015 ' + (days[0].d + days.length - 1) + 'DEC M/U-  00:12', 'Layover- PHX, SAN');
  let no = 9000;
  days.forEach((day, k) => day.legs.forEach((l, i) => all.push({ k, i, l, rpt: day.rpt, dep: (day.d + (day.late || 0)) * 1440 + mins(l[2]), arr: (day.d + (day.late || 0) + (l[4] || 0)) * 1440 + mins(l[3]), no: ++no })));
  all.forEach((f, n) => {
    const next = all[n + 1], at = (t) => hm(t % 1440) + ' ' + Math.floor(t / 1440) + 'DEC';
    out.push('DL' + f.no + ' : ' + f.l[0] + '-' + f.l[1]);
    if (!f.i && f.k) out.push('Rpt- ' + f.rpt + ' ' + days[f.k].d + 'DEC Apr Rpt-');
    const blk = f.l[5] || (f.arr - f.dep), turn = next ? next.dep - f.arr : o.turn;
    out.push('Dep- ' + at(f.dep) + ' Gate- 21', 'Arr- ' + at(f.arr) + ' Gate- HO7 y', 'Blk- ' + dur(blk) + (turn ? '/Turn- ' + dur(turn) : '') + ' Eqp/Ship- 738/3770', 'M/U- 00:00');
    if (f.l[6]) out.push(f.l[6]);
    if ((next && next.k !== f.k) || (!next && o.end !== null && o.end !== 'release')) out.push('LAYOVER: ' + f.l[1], 'HOTEL SOMEWHERE BAYSIDE 555-010-2600', 'SHUTTLE ONE 555-010-2727 >', 'LIMO Rest- ' + (next ? dur(next.dep - f.arr - 90) : '13:20'));
    if (!next && o.end === 'release') out.push('Rls- ' + hm((f.arr + 30) % 1440) + ' ' + days[f.k].d + 'DEC');
  });
  return out.join('\n');
}
const DAYS = [
  { d: 10, rpt: '0540', legs: [['SLC', 'PHX', '0640', '1020']] },
  { d: 11, rpt: '0610', legs: [['PHX', 'DFW', '0715', '1005'], ['DFW', 'SAN', '1130', '1425']] },
  { d: 12, rpt: '1200', legs: [['SAN', 'ATL', '1300', '1430'], ['ATL', 'MCO', '1530', '1700'], ['MCO', 'DTW', '1800', '2045']] },
  { d: 13, rpt: '1115', legs: [['DTW', 'SLC', '1215', '1400'], ['SLC', 'DTW', '1500', '1700'], ['DTW', 'MSP', '1800', '1900'], ['MSP', 'SLC', '2000', '2330']] },
];
const html = (p) => p.whole().split('id="f117-read-card"')[1].split('<textarea')[0];
const card = (p) => text(html(p));
const buttons = (p) => html(p).split('id="f117-duty-').slice(1).map((b) => text(b.replace(/^[^>]*>/, '').split('</button>')[0]));
const notes = (p) => text(html(p).split('id="f117-read-doubts">')[1].split('</div>')[0]);
const keep = (p) => { const s = p.saved(); return [s.reportRaw, s.dutyDate, s.segments, s.depApt, s.legs.map((l) => l.depApt + l.arrApt + hm(l.depLocal) + hm(l.arrLocal) + (l.isDH ? 'DH' : ''))]; };
const want = (day) => [day.rpt, '2026-12-' + day.d, day.legs.length, day.legs[0][0], day.legs.map((l) => l[0] + l[1] + l[2] + l[3])];
const fdp = (p) => text(p.results()).match(/Max FDP[^0-9]*(\d+:\d+)/)[1];
const noLimit = (p) => { assert.doesNotMatch(p.results(), /Max FDP/); assert.ok(!p.saved().reportRaw && !p.saved().legs.length && !p.saved().segments); };
// every day on its own, whatever was lost
function allDays(t, days, why) {
  const p = pasted(t);
  assert.strictEqual(buttons(p).length, days.length, why + '\n' + buttons(p).join('\n') + '\n' + t);
  noLimit(p);
  days.forEach((d, k) => assert.deepStrictEqual(keep(pick(p, k)), want(d), why + ', day ' + (k + 1)));
  return p;
}

test('2, 3 and 4 days: a question with a button per duty, no limit before the choice; then that duty alone', () => {
  for (const n of [2, 3, 4]) allDays(trip(DAYS.slice(0, n)), DAYS.slice(0, n), n + ' days');
  const p = pasted(trip(DAYS.slice(0, 2)));
  assert.deepStrictEqual(buttons(p), ['Thu 10 Dec · SLC–PHX · 1 flight', 'Fri 11 Dec · PHX–DFW–SAN · 2 flights']);
  assert.match(card(p), /2 duties/);
  assert.match(text(p.results()), /No limit yet.*Pick/);
  p.calc();
  assert.doesNotMatch(p.results(), /Max FDP/, 'Calculate doesn\'t help');
  pick(p, 1);
  assert.match(text(p.results()), /Max FDP/);
  assert.strictEqual(buttons(p).length, 2, 'the other day stays one tap away');
  assert.match(html(p), /id="f117-duty-1"[^>]*aria-pressed="true"/);
  assert.match(card(p), /Report 0610 · Date 2026-12-11 · From PHX · 2 flights/);
});

test('limits of each day = the same duty typed in by hand = its own text alone', () => {
  const p = pasted(trip(DAYS));
  DAYS.forEach((d, k) => {
    pick(p, k);
    const hand = openPage(Object.assign({}, p.saved(), { legs: [], reportRaw: d.rpt, dutyDate: '2026-12-' + d.d, segments: d.legs.length, depApt: d.legs[0][0] }), NOW);
    hand.calc();
    assert.strictEqual(fdp(p), fdp(hand), 'day ' + (k + 1));
    const alone = pasted(trip([d]));
    assert.strictEqual(buttons(alone).length, 0);
    assert.strictEqual(text(p.results()), text(alone.results()));
  });
});

test('the layover line misread or gone, the hotel lines gone, Turn gone, Rpt gone: still two days', () => {
  const two = DAYS.slice(0, 2), t = trip(two);
  const cut = (re, to) => { const r = t.replace(re, to); assert.notStrictEqual(r, t, String(re)); return r; };
  const noHotel = (s) => s.split('\n').filter((l) => !/HOTEL|SHUTTLE|LIMO/.test(l)).join('\n');
  for (const left of ['Lavover: PHX', '(=N', '', '= LAYOVFR PHX']) {
    allDays(cut(/LAYOVER: PHX/, left), two, 'header "' + left + '"');
    allDays(noHotel(cut(/LAYOVER: PHX/, left)), two, 'header "' + left + '", no hotel');
    allDays(noHotel(cut(/LAYOVER: PHX/, left)).replace(/\/Turn- 20:55/, ''), two, 'and no Turn');
    // nothing but the times
    const p = pasted(noHotel(cut(/LAYOVER: PHX/, left)).replace(/\/Turn- 20:55/, '').replace(/Rpt- 0610.*\n/, ''));
    assert.strictEqual(buttons(p).length, 2, 'only the times, "' + left + '"');
  }
  // without any date, and with the date of the second day read as the first
  const noDates = noHotel(t).replace(/LAYOVER.*\n/, '').replace(/Rpt- 0610.*\n/, '');
  assert.strictEqual(buttons(pasted(noDates.replace(/(Dep|Arr)- (\d{4}) \d\dDEC/g, '$1- $2'))).length, 2);
  assert.strictEqual(buttons(pasted(noDates.replace(/(Dep|Arr)- (\d{4}) 11DEC/g, '$1- $2 10DEC'))).length, 2);
});

test('the report not in the picture: said, the box stays empty, no limit; never the report of another day', () => {
  const p = pick(pasted(trip(DAYS.slice(0, 2)).replace(/Rpt- 0610.*\n/, '')), 1);
  assert.deepStrictEqual([p.saved().reportRaw, p.saved().dutyDate, p.saved().segments], ['', '2026-12-11', 2]);
  assert.match(card(p), /Its report isn't in the picture|Its report isn't in the text/);
  assert.doesNotMatch(p.results(), /Max FDP/);
  p.calc();
  assert.doesNotMatch(p.results(), /Max FDP/);
  fill(p, 'f117-report', '0610');
  p.calc();
  const right = pick(pasted(trip(DAYS.slice(0, 2))), 1);
  assert.strictEqual(fdp(p), fdp(right));
  // the trip's head over a later day: one duty, and its report is not the head's
  const t = trip(DAYS.slice(0, 2)).split('\n'), at = t.findIndex((l) => /: PHX-DFW/.test(l));
  const single = pasted(t.slice(0, 7).concat(t.slice(at)).filter((l) => !/0610/.test(l)).join('\n'));
  assert.deepStrictEqual([buttons(single).length, single.saved().reportRaw, single.saved().dutyDate, single.saved().segments], [0, '', '2026-12-11', 2]);
  const own = pasted(t.slice(0, 7).concat(t.slice(at)).join('\n'));
  assert.deepStrictEqual(keep(own), want(DAYS[1]));
});

test('past midnight, a turn, a long sit: one duty, no question', () => {
  const night = { d: 10, rpt: '2100', legs: [['LAX', 'SLC', '2200', '0050', 1]] };
  const t = trip([night], { turn: 50 }) .replace(/LAYOVER[^]*/, '') + 'DL9009 : SLC-ATL\nDep- 0140 11DEC\nArr- 0645 11DEC\nBlk- 3:05/Turn- 14:00';
  const p = pasted(t);
  assert.deepStrictEqual([buttons(p).length, p.saved().segments, p.saved().reportRaw, p.saved().dutyDate], [0, 2, '2100', '2026-12-10']);
  // report before midnight, takeoff after it
  const late = pasted('Rpt- 2330 10DEC\nDL9001 : LAX-ATL\nDep- 0030 11DEC\nArr- 0745 11DEC\nBlk- 4:15');
  assert.deepStrictEqual([late.saved().reportRaw, late.saved().dutyDate], ['2330', '2026-12-10']);
  for (const sit of ['1200', '1500', '1900']) {
    const s = pasted(trip([{ d: 10, rpt: '0540', legs: [['SLC', 'PHX', '0640', '1020'], ['PHX', 'DFW', sit, hm(mins(sit) + 170)]] }]));
    assert.deepStrictEqual([buttons(s).length, s.saved().segments], [0, 2], sit);
  }
  // over the new year, and the next flight leaves before the landing printed (a delay)
  assert.strictEqual(buttons(pasted('Rpt- 2200 31DEC\nDL9001 : LAX-SLC\nDep- 2300 31DEC\nArr- 0150 01JAN\nDL9002 : SLC-ATL\nDep- 0240 01JAN\nArr- 0745 01JAN')).length, 0);
  assert.strictEqual(buttons(pasted('Rpt- 0600 10DEC\nDL9001 : ATL-MCO\nDep- 0700\nArr- 1020\nDL9002 : MCO-SLC\nDep- 1010\nArr- 1245')).length, 0);
  // a date misread in one line doesn't cut a duty
  const t2 = trip([DAYS[1]]);
  for (const [a, b] of [['Dep- 1130 11DEC', 'Dep- 1130 13DEC'], ['Arr- 1005 11DEC', 'Arr- 1005 03DEC'], ['Dep- 0715 11DEC', 'Dep- 0715 10DEC']]) {
    assert.ok(t2.includes(a));
    assert.strictEqual(buttons(pasted(t2.replace(a, b))).length, 0, b);
  }
});

test('a duty past midnight, then a rest: two duties', () => {
  const days = [{ d: 10, rpt: '1800', legs: [['LAX', 'SLC', '1900', '2150'], ['SLC', 'ATL', '2300', '0410', 1]] }, { d: 11, rpt: '1700', legs: [['ATL', 'MCO', '1800', '1930']] }];
  allDays(trip(days), days, 'past midnight');
});

test('headers lost on either side of the layover, and on both: each flight in its own day', () => {
  const t = trip(DAYS.slice(0, 3)), heads = t.split('\n').filter((l) => /^DL9/.test(l));
  for (const lost of [[0], [1], [2], [0, 1], [1, 2], [2, 3], [0, 1, 2, 3, 4, 5]]) for (const left of ['(R', '']) {
    const p = pasted(lost.reduce((s, i) => s.replace(heads[i], left), t));
    assert.strictEqual(buttons(p).length, 3, lost + ' ' + left);
    DAYS.slice(0, 3).forEach((d, k) => { pick(p, k); assert.deepStrictEqual([p.saved().reportRaw, p.saved().segments, p.saved().legs.map((l) => hm(l.depLocal))], [d.rpt, d.legs.length, d.legs.map((l) => l[2])], lost + ' day ' + k); });
  }
  // the same times on two days are two flights
  const same = [{ d: 10, rpt: '0540', legs: [['SLC', 'PHX', '0640', '1020']] }, { d: 11, rpt: '0540', legs: [['PHX', 'SLC', '0640', '1020']] }];
  const p = pasted(trip(same).replace('DL9002 : PHX-SLC', '(R'));
  assert.strictEqual(buttons(p).length, 2);
  assert.strictEqual(pick(p, 1).saved().segments, 1);
});

test('a day with a deadhead: counted as today, and only its own flight is one', () => {
  const days = [DAYS[0], { d: 11, rpt: '0610', legs: [['PHX', 'DFW', '0715', '1005', 0, 0, 'Confirmation # ABC123'], ['DFW', 'SAN', '1130', '1425']] }, { d: 12, rpt: '1200', legs: [['SAN', 'ATL', '1300', '1430'], ['ATL', 'MCO', '1530', '1700', 0, 0, 'Deadhead']] }];
  const p = pasted(trip(days));
  days.forEach((d, k) => {
    const alone = pasted(trip([d]));
    assert.deepStrictEqual(keep(pick(p, k)), keep(alone));
    assert.strictEqual(text(p.results()), text(alone.results()));
  });
  assert.deepStrictEqual(pick(p, 1).saved().legs.map((l) => l.isDH), [true, false]);
});

test('cut off at the bottom: "May go on below the picture." on the last duty; not with a layover or release below it', () => {
  const two = DAYS.slice(0, 2), more = /May go on below the (picture|text)\./;
  const open = pasted(trip(two, { end: null }));
  assert.doesNotMatch(buttons(open)[0], more);
  assert.match(buttons(open)[1], more);
  assert.match(notes(pick(open, 1)), more);
  assert.doesNotMatch(notes(pick(open, 0)), more);
  for (const o of [{ end: 'layover' }, { end: 'release' }, { end: null, turn: 990 }]) assert.doesNotMatch(buttons(pasted(trip(two, o)))[1], more, JSON.stringify(o));
  // cut in the middle of a flight
  const half = trip(two, { end: null }).split('\n').slice(0, -3).join('\n');
  assert.match(buttons(pasted(half))[1], more);
  // one duty: only when its last flight has a turn to another one
  assert.match(card(pasted(trip([DAYS[1]], { end: null, turn: 77 }))), more);
  assert.doesNotMatch(card(pasted(trip([DAYS[1]], { end: null }))), more);
});

test('cut off at the top: the first duty has no report and may begin above', () => {
  const t = trip(DAYS.slice(0, 2)).split('\n');
  const p = pasted(t.slice(t.findIndex((l) => /^Arr- 1020/.test(l))).join('\n'));
  assert.strictEqual(buttons(p).length, 2);
  assert.match(buttons(p)[0], /May begin above the (picture|text)\./);
  pick(p, 0);
  assert.deepStrictEqual([p.saved().reportRaw, p.saved().dutyDate, p.saved().segments], ['', '2026-12-10', 1]);
  assert.deepStrictEqual(keep(pick(p, 1)), want(DAYS[1]));
});

test('a flight that isn\'t in the text at all: said where the airports don\'t meet, also for one duty', () => {
  const gap = { d: 11, rpt: '0610', legs: [['PHX', 'DFW', '0715', '1005'], ['DEN', 'SAN', '1416', '1738']] };
  const says = /A flight may be missing between DFW and DEN\./;
  const p = pasted(trip([gap]));
  assert.match(card(p), says);
  assert.strictEqual(p.saved().segments, 2);
  const two = pasted(trip([DAYS[0], gap]));
  assert.match(buttons(two)[1], /PHX–DFW, DEN–SAN · 2 flights/);
  assert.match(card(pick(two, 1)), says);
  assert.doesNotMatch(card(pick(two, 0)), says);
  assert.doesNotMatch(card(pasted(trip([DAYS[2]]))), /may be missing/);
  // an airport that wasn't read is no gap
  assert.doesNotMatch(card(pasted(trip([DAYS[2]]).replace('DL9002 : ATL-MCO', '(R'))), /may be missing/);
});

test('the same duty twice is not two days; a second page with the trip\'s head again neither', () => {
  const t = trip([DAYS[1]]).replace(/LAYOVER[^]*/, '');
  assert.strictEqual(buttons(pasted(t + t)).length, 0);
  const l = trip([DAYS[1]]).split('\n'), at = l.findIndex((x) => /DFW-SAN/.test(x));
  assert.strictEqual(buttons(pasted(l.slice(0, at).concat(l.slice(0, 7), l.slice(at)).join('\n'))).length, 0);
});

test('another day keeps nothing of the one before; Read again asks again; Clear and Clear legs take the question away', () => {
  const p = pasted(trip(DAYS.slice(0, 3)));
  pick(p, 2);
  fill(p, 'f117-latt-flight', '1:00');
  pick(p, 0);
  assert.deepStrictEqual(keep(p), want(DAYS[0]));
  assert.strictEqual(p.saved().latt.flightRaw, '');
  const box = p.el('f117-read-text');
  box.value = trip(DAYS.slice(0, 2)); box.fire('input'); p.el('f117-read-again').fire('click');
  assert.strictEqual(buttons(p).length, 2);
  noLimit(p);
  assert.ok(!JSON.stringify(p.saved()).includes('Rest-'), 'the text isn\'t saved');
  pick(p, 1);
  p.el('f117-clear-legs').fire('click');
  assert.ok(!p.whole().includes('f117-duty-'));
});

test('the employee number and hotel phone numbers are out of the text before it is shown or kept', () => {
  for (const bar of ['PPR: 001234567', 'PPR 001234567 v9.1', 'il PPR: OO1234567 TESTER', 'PPR:\n001234567', 'FPR: 001234567', 'P PR: 001234567']) {
    const p = pasted(trip(DAYS.slice(0, 2)) + '\n' + bar);
    for (const s of [p.whole(), p.window._f117LastOcrText]) {
      assert.doesNotMatch(s, /1234567|TESTER/, bar);
      assert.doesNotMatch(s, /555-010/);
      assert.match(s, /HOTEL SOMEWHERE BAYSIDE/);
    }
    assert.deepStrictEqual(keep(pick(p, 1)), want(DAYS[1]));
  }
  // in one line with a flight's times: only the number goes
  const p = pasted(trip([DAYS[1]]).replace('Arr- 1425 11DEC', 'PPR: 001234567 Arr- 1425 11DEC'));
  assert.deepStrictEqual(keep(p), want(DAYS[1]));
  assert.ok(!p.whole().includes('1234567'));
  // also typed into the box and read again
  const b = p.el('f117-read-text');
  b.value = trip([DAYS[1]]) + '\nPPR: 007654321'; b.fire('input'); p.el('f117-read-again').fire('click');
  assert.ok(!p.whole().includes('7654321'));
});
