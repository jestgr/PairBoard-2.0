'use strict';

// Made-up trips in the crew site's layout, from a short description. Arrival times, FDP and rest follow from it.
// make(c, { number, start: '2027-01-04', days: [{ report: '1015', fdp?, limits: '13.30/16.00' | null, legs: ['1182 JFK 1115 ATL 2.35', 'D640 BNA …'] }],
// tl, mcd, trp, dpa, adg (minutes), extra }). A leg can end with its minutes under: '1182 JFK 1115 ATL 2.35 0.10'.

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const two = (n) => String(n).padStart(2, '0');
const wrap = (m) => ((m % 1440) + 1440) % 1440;
const dur = (m) => Math.floor(m / 60) + '.' + two(m % 60);
const clock = (m) => two(Math.floor(wrap(m) / 60)) + two(wrap(m) % 60);
const mins = (s) => +s.slice(0, -2).replace('.', '') * 60 + +s.slice(-2);

function make(c, t) {
  const Z = c.APTTZ, day0 = Z.dayStart(t.start), key = (m) => new Date(m * 60000).toISOString().slice(0, 10);
  const out = [], days = [];
  let when = day0;
  t.days.forEach((d) => {
    const date = when, k = key(date);
    let prev = null;
    const legs = d.legs.map((s) => {
      const [flt, dep, at, arr, blk, mu] = s.split(' ');
      let abs = date + mins(at) - Z.get(dep, k, mins(at));
      if (prev != null && abs < prev) abs += 1440;
      const end = abs + mins(blk);
      prev = end;
      return { flt, dep, arr, depT: mins(at), blk: mins(blk), mu: mu ? mins(mu) : 0, abs, end, arrT: wrap(end + Z.offsetAt(arr, end)) };
    });
    const first = legs[0], last = legs[legs.length - 1], report = first.abs - wrap(first.depT - mins(d.report));
    days.push({ d, date, legs, report, last });
    const local = last.end + 30 + Z.offsetAt(last.arr, last.end);
    when = (d.off ? d.off * 1440 : 1440) + Math.max(date, Math.floor(local / 1440) * 1440 - 1440);
  });
  const dd = (m) => +key(m).slice(8);
  out.push('   NYC   PILOT 73N         *** ROTATION OPER',
    `${t.number || '4821'}     POS-A        EFFECTIVE ${MONTHS[+t.start.slice(5, 7) - 1]}${t.start.slice(8)}          CHECK IN AT ${dur(mins(days[0].d.report))}`,
    'DAY  FLT  T DEPARTS  ARRIVES C BLK  M/U  TURN M EQP');
  let block = 0, dead = 0, under = 0, deadUnder = 0;
  days.forEach((x, i) => {
    if (i) out.push(`    ACTUAL REPORT TIME ${x.d.report}/${two(dd(x.date))}`);
    x.legs.forEach((l, j) => {
      const next = x.legs[j + 1], dh = /^D\d/.test(l.flt);
      if (dh) { dead += l.blk; deadUnder += l.mu; } else { block += l.blk; under += l.mu; }
      out.push(`  ${j ? '  ' : dd(x.date)}  ${l.flt} ${l.dep} ${clock(l.depT)} ${l.arr}.${clock(l.arrT)}   ${dur(l.blk)} ${dur(l.mu)}  ${next ? dur(next.abs - l.end) : ''}`);
    });
    out.push(`                                ${dur(x.legs.reduce((n, l) => n + (/^D\d/.test(l.flt) ? 0 : l.blk), 0))}BL`);
    if (x.d.limits) out.push(`                PWA  FDP/SKD MAX/ACT MAX  ${x.d.fdp || dur(x.last.end - x.report)}/${x.d.limits}`);
    const n = days[i + 1];
    if (n) out.push(`${x.d.city || x.last.arr}  ${dur(n.report - x.last.end - 30)}/HOTEL NAME`);
  });
  // As the crew site does: the line above REGULAR has the parts of the credit that aren't flying. The line under it has the
  // totals of other ways to work out the pay, under the same codes: they are no parts (ADG there is often the whole credit).
  const n = (k) => t[k] || 0, away = days[days.length - 1].last.end - days[0].report;
  const tl = t.tl != null ? t.tl : block + under + dead + deadUnder + n('mcd') + n('trp') + n('dpa') + n('adg');
  out.push(`          ${dur(n('mcd'))}MCD  ${dur(n('trp'))}TRP  ${dur(n('dpa'))}DPA  ${dur(n('adg'))}ADG`);
  for (const kind of ['REGULAR', 'RESERVE']) {
    out.push(`${kind}- ${dur(tl)}TL  ${dur(block)}TBL  ${dur(under)}TBMU  ${dur(dead)}TDHD  ${dur(deadUnder)}TDMU`,
      `          ${dur(days.length * 300)}TDC  ${dur(block + dead)}DPM  0.00DPA  ${dur(tl - 7)}TRP ${dur(tl)}ADG`);
  }
  out.push(`TAFB  ${dur(away + 45)}CR / TAFB  ${dur(away + 30)}EX`);
  if (t.extra) out.push(t.extra);
  return out.join('\n');
}

// The trip of the drawings, and what became of it after a reroute.
const LONG = { number: '4821', start: '2027-01-04', adg: 380, days: [
  { report: '1015', limits: '13.30/16.00', legs: ['1182 JFK 1115 ATL 2.35', '2045 ATL 1505 MSY 1.35'] },
  { report: '0700', limits: '12.30/15.00', legs: ['1431 MSY 0745 ATL 1.30', '2210 ATL 1120 CHS 1.10', '2210 CHS 1320 ATL 1.15', '877 ATL 1550 BNA 1.10'] },
  { report: '1000', limits: '13.30/16.00', legs: ['D640 BNA 1045 ATL 1.10', '1733 ATL 1420 DEN 3.25'] },
  { report: '1400', limits: '11.30/14.00', legs: ['655 DEN 1445 MSP 2.00', '1290 MSP 1905 BOS 2.45'] },
  { report: '1500', limits: '11.30/14.00', legs: ['930 BOS 1545 JFK 1.20'] }] };
const FLOWN = JSON.parse(JSON.stringify(LONG));
FLOWN.days[1].legs[3] = '912 ATL 1610 RDU 1.20';
FLOWN.days[2] = { report: '0915', limits: '13.30/16.00', legs: ['D318 RDU 1000 ATL 1.30', '1733 ATL 1420 DEN 3.25'] };

module.exports = { make, LONG, FLOWN };
