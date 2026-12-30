'use strict';

// Airport → UTC offset (APTTZ), and what the FAR 117 page does with it. 28 Dec 2026: the page had its own table of offsets, with
// MEM, PNS, VPS, YHZ and others in the wrong zone. Expected times are typed in by hand; zones_2026f.json holds the official rules
// (IANA tzdata 2026f: offset at the start of 2026, then the UTC time of each change and the offset after it).

const test = require('node:test');
const assert = require('node:assert');
const { openPage, zones, text, html } = require('./far117_page');
const official = require('./zones_2026f.json');

const { get, known, airports } = zones();
const H = (h) => h * 60;
const DAYS = ['2026-01-15', '2026-03-15', '2026-07-15', '2026-10-15', '2026-11-15', '2026-12-28', '2027-01-15', '2027-03-20', '2027-07-15'];

function officialOffset(zone, utcMs) {
  const r = official[zone];
  let off = r[0];
  for (let i = 1; i < r.length; i += 2) if (utcMs >= Date.parse(r[i])) off = r[i + 1];
  return off;
}
function nodeOffset(zone, utcMs) {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', dateStyle: 'short', timeStyle: 'medium' }).format(utcMs);
  return (Date.parse(s.replace(', ', 'T') + 'Z') - utcMs) / 60000;
}
const NEW_RULES = ['America/Winnipeg', 'America/Edmonton', 'America/Vancouver', 'America/Havana', 'America/Asuncion', 'Africa/Casablanca'];

test('every airport, noon local, nine dates: the official offset, and Node\'s own Intl', () => {
  assert.ok(Object.keys(airports).length > 1000);
  const wrong = [];
  for (const [code, zone] of Object.entries(airports)) {
    for (const day of DAYS) {
      const off = get(code, day), utc = Date.parse(day + 'T12:00:00Z') - off * 60000;
      if (off !== officialOffset(zone, utc)) wrong.push([code, day, off, officialOffset(zone, utc)]);
      if (!NEW_RULES.includes(zone) && off !== nodeOffset(zone, utc)) wrong.push([code, day, off, 'Node: ' + nodeOffset(zone, utc)]);
    }
  }
  assert.deepStrictEqual(wrong, []);
});

test('every zone, both sides of each clock change of 2026 and 2027', () => {
  const { offsetAt } = zones();
  const first = {};
  for (const [code, zone] of Object.entries(airports)) first[zone] = first[zone] || code;
  let changes = 0;
  for (const [zone, code] of Object.entries(first)) {
    if (zone === 'Europe/Chisinau') continue;                       // the hour of its change was corrected later (01Z, not 00Z)
    for (let i = 1; i < official[zone].length; i += 2) {
      const at = Date.parse(official[zone][i]) / 60000;
      assert.strictEqual(offsetAt(code, at - 1), official[zone][i - 1], code + ' before ' + official[zone][i]);
      assert.strictEqual(offsetAt(code, at), official[zone][i + 1], code + ' after ' + official[zone][i]);
      changes++;
    }
  }
  assert.ok(changes > 200, changes + ' changes');
});

test('the airports that were wrong (offsets typed in by hand: January, July, 28 December)', () => {
  const rows = {
    MEM: [-6, -5, -6], PNS: [-6, -5, -6], VPS: [-6, -5, -6], RST: [-6, -5, -6], YHZ: [-4, -3, -4], BDA: [-4, -3, -4], YXE: [-6, -6, -6],
    TIJ: [-8, -7, -8], CJS: [-7, -6, -7], NAS: [-5, -4, -5], ELH: [-5, -4, -5], GGT: [-5, -4, -5], CCS: [-4, -4, -4], ASU: [-3, -3, -3], SCL: [-3, -4, -3],
    PDL: [-1, 0, -1], TER: [-1, 0, -1], ACE: [0, 1, 0], LPA: [0, 1, 0], TFS: [0, 1, 0], TFN: [0, 1, 0], BEY: [2, 3, 2], CAI: [2, 3, 2],
    ADL: [10.5, 9.5, 10.5], MEL: [11, 10, 11], SYD: [11, 10, 11], AKL: [13, 12, 13], CHC: [13, 12, 13], WLG: [13, 12, 13],
    // clocks not changed any more since autumn 2026
    YVR: [-8, -7, -7], YYC: [-7, -6, -6], YEG: [-7, -6, -6], YWG: [-6, -5, -5], HAV: [-5, -4, -4], CMN: [1, 1, 0],
    // were missing
    LAS: [-8, -7, -8], IND: [-5, -4, -5], SDF: [-5, -4, -5], RSW: [-5, -4, -5], DAB: [-5, -4, -5], HSV: [-6, -5, -6], GPT: [-6, -5, -6], ECP: [-6, -5, -6], DJT: [-5, -4, -5],
    // were wrong or unusable in the other list
    EVV: [-6, -5, -6], IMT: [-6, -5, -6], LWS: [-8, -7, -8], DIK: [-7, -6, -7], HOT: [-6, -5, -6], YQM: [-4, -3, -4],
    // must not change
    ATL: [-5, -4, -5], JFK: [-5, -4, -5], DEN: [-7, -6, -7], PHX: [-7, -7, -7], LAX: [-8, -7, -8], LHR: [0, 1, 0], HNL: [-10, -10, -10], NRT: [9, 9, 9], DEL: [5.5, 5.5, 5.5],
  };
  const got = {};
  for (const code of Object.keys(rows)) got[code] = ['2026-01-15', '2026-07-15', '2026-12-28'].map((d) => get(code, d) / 60);
  assert.deepStrictEqual(got, rows);
});

test('one list only: no table of offsets in the page any more', () => {
  assert.strictEqual((html.match(/'?ATL'?\s*:\s*\[-300/g) || []).length, 0);
  assert.strictEqual((html.match(/\bMEM'?\s*:\s*(\[|'America)/g) || []).length, 1);
});

test('a browser with new data is left alone; one that doesn\'t know a zone says unknown', () => {
  const asked = [];
  const intl = (map) => ({ DateTimeFormat: function(loc, o) {
    asked.push(o.timeZone);
    const to = map[o.timeZone];
    if (to === null) throw new RangeError('unknown zone');
    return new Intl.DateTimeFormat(loc, { ...o, timeZone: to || o.timeZone });
  } });
  const fresh = zones(intl({ 'America/Vancouver': 'America/Phoenix' }));
  assert.strictEqual(fresh.get('YVR', '2026-12-28'), H(-7));
  const later = zones(intl({ 'America/Vancouver': 'America/Phoenix' }));
  later.get('YVR', '2030-07-01');
  assert.ok(asked.includes('America/Vancouver'));
  const old = zones(intl({ 'America/Ciudad_Juarez': null }));
  assert.strictEqual(old.known('CJS'), false);
  assert.strictEqual(old.get('CJS', '2026-12-28'), null);
  assert.strictEqual(known('XQZ'), false);
  assert.strictEqual(get('XQZ', '2026-12-28'), null);
});

test('the clock time decides on the day of a change; the hour that comes twice, the hour that is skipped', () => {
  const { momentsOf } = zones();
  assert.deepStrictEqual([get('ATL', '2026-11-01', 30), get('ATL', '2026-11-01', H(5))], [H(-4), H(-5)]);
  assert.deepStrictEqual([get('ATL', '2027-03-14', 30), get('ATL', '2027-03-14', H(5))], [H(-5), H(-4)]);
  const twice = momentsOf('ATL', '2026-11-01', 90);
  assert.strictEqual(twice[1] - twice[0], 60);
  assert.strictEqual(momentsOf('ATL', '2027-03-14', 150).length, 1);
});

// ── The page ────────────────────────────────────────────────────────
const p2 = (n) => String(n).padStart(2, '0');
const hm = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(2);
const state = (o) => ({ depApt: 'ATL', baseCity: 'ATL', dutyDate: '2026-12-28', segments: 1, crewType: '2pilot', restClass: '1',
  tzMode: 'auto', tzManualZone: '', legs: [], rapEnabled: false, rapStartRaw: '', latt: { blockRaw: '', taxiOutRaw: '', taxiInRaw: '' }, ...o,
  reportRaw: o.report, reportMins: mins(o.report) });
// a leg as an older version saved it: with its offsets and Zulu times
const leg = (dep, arr, t1, t2, block, extra) => ({ depApt: dep, arrApt: arr, depLocal: mins(t1), arrLocal: mins(t2), blockMins: block, isDH: false,
  depZ: null, arrZ: null, depOffset: null, arrOffset: null, ...extra });
const limitShown = (page) => (text(page.results()).match(/LLBI(?: \(not certain\))? (\S+Z(?: \([^)]*\))?)/) || [])[1];

test('into MEM: the limit in Memphis time', () => {
  // report 06:00 ATL = 11:00Z, 13 hours = 00:00Z = 18:00 in Memphis (it said 19:00)
  const page = openPage(state({ report: '0600', legs: [leg('ATL', 'MEM', '0700', '0720', 80, { depZ: 720, arrZ: 740, depOffset: -300, arrOffset: -300 })] }));
  page.calc();
  assert.strictEqual(limitShown(page), '00:00Z (18:00L MEM)');
  assert.match(text(page.whole()), /07:20 L 13:20Z/);              // the wrong Zulu time in the saved state is worked out again
});

test('out of MEM, base ATL: the report is an hour later in base time', () => {
  // 05:30 Memphis = 11:30Z = 06:30 ATL: 13 hours from 06:30, not 12 from 05:30
  const page = openPage(state({ depApt: 'MEM', report: '0530' }));
  const r = page.calc();
  assert.deepStrictEqual([r.reportZ, r.maxFDP, r.llbiZ], [H(11) + 30, H(13), H(24) + 30]);
});

for (const [code, off] of [['PNS', -6], ['VPS', -6], ['YHZ', -4], ['BDA', -4], ['ATL', -5], ['JFK', -5], ['DEN', -7], ['PHX', -7], ['LAX', -8], ['LHR', 0]]) {
  test('report at ' + code + ', and the limit shown in ' + code + ' time', () => {
    const page = openPage(state({ depApt: code, report: '0900', legs: [leg(code, code, '1000', '1200', 120, { depOffset: H(off), arrOffset: H(off) })] }));
    const r = page.calc();
    assert.strictEqual(r.reportZ, H(9 - off));
    const end = r.llbiZ + H(off);
    assert.strictEqual(limitShown(page), hm(((r.llbiZ % 1440) + 1440) % 1440) + 'Z (' + hm(((end % 1440) + 1440) % 1440) + 'L ' + code + ')');
  });
}

test('legs over midnight stand on their own day', () => {
  const page = openPage(state({ report: '2100', legs: [leg('ATL', 'MEM', '2200', '2225', 85), leg('MEM', 'ATL', '2330', '0150', 80)] }));
  page.calc();
  // ATL 22:00 = 03:00Z (+1), MEM 22:25 = 04:25Z, MEM 23:30 = 05:30Z, ATL 01:50 the next day = 06:50Z
  assert.deepStrictEqual(page.legs().map((l) => [l.depZ, l.arrZ]), [[1620, 1705], [1770, 1850]]);
  assert.match(page.results(), /ATL {2}06:50Z \/ 01:50L/);         // on the timeline (it was lost: 24 hours too early)
});

test('trailing deadhead: the duty period ends at the last working landing, also after midnight', () => {
  const page = openPage(state({ report: '2100', legs: [leg('ATL', 'MEM', '2350', '0010', 80), leg('MEM', 'ATL', '0100', '0320', 80, { isDH: true })] }));
  page.calc();
  assert.match(text(page.results()), /end at last operating leg arrival \(06:10Z \(00:10L MEM\)\)/);
  assert.match(page.results(), /FDP↓ MEM {2}06:10Z \/ 00:10L/);
});

test('night of 31 Oct to 1 Nov: each time has the offset of its own moment', () => {
  const s = (o) => state({ dutyDate: '2026-10-31', depApt: 'ATL', ...o });
  const page = openPage(s({ report: '2300', legs: [leg('ATL', 'MEM', '2359', '0400', 0)] }));
  const r = page.calc();
  // 23:00 EDT = 03:00Z, 10 hours = 13:00Z = 07:00 in Memphis (CST), not 08:00
  assert.deepStrictEqual([r.reportZ, r.llbiZ], [H(27), H(37)]);
  assert.strictEqual(limitShown(page), '13:00Z (07:00L MEM)');
  assert.deepStrictEqual([page.legs()[0].depZ, page.legs()[0].arrZ], [H(28) - 1, H(34)]);   // 04:00 CST = 10:00Z
  // reports on the day itself, before and after the change
  assert.strictEqual(openPage(s({ dutyDate: '2026-11-01', report: '0030' })).calc().reportZ, H(4) + 30);
  assert.strictEqual(openPage(s({ dutyDate: '2026-11-01', report: '0500' })).calc().reportZ, H(10));
  assert.strictEqual(openPage(s({ dutyDate: '2027-03-14', report: '0030' })).calc().reportZ, H(5) + 30);
  assert.strictEqual(openPage(s({ dutyDate: '2027-03-14', report: '0500' })).calc().reportZ, H(9));
});

test('the hour that comes twice: the first one, which gives the earlier limit', () => {
  assert.strictEqual(openPage(state({ dutyDate: '2026-11-01', report: '0130' })).calc().reportZ, H(5) + 30);
});

test('latest takeoff after the clock change is shown in the new time', () => {
  const page = openPage(state({ dutyDate: '2026-10-31', report: '2300', latt: { blockRaw: '0200', taxiOutRaw: '', taxiInRaw: '' } }));
  page.latt();
  assert.match(text(page.lattCard()), /Latest Legal Block-In 13:00Z \(\+1\) 08:00L/);      // EST
  assert.match(text(page.lattCard()), /Latest Pushback .* 11:00Z \(\+1\) 06:00L/);
});

test('WOCL on the day of the change follows the base clock', () => {
  // 1 Nov: 02:00-05:59 EST = 07:00-10:59Z (06:00Z with the summer offset)
  const page = openPage(state({ dutyDate: '2026-10-31', report: '2300' }));
  page.calc();
  assert.match(text(page.results()), /07:00–10:59Z/);
});

const PASTE = (a, b) => ['Rpt- 0600 28DEC', `DL9001 : ${a}-${b}`, 'Dep- 0700 28DEC Arr- 0820 28DEC Blk- 1:20'].join('\n');

test('unknown departure airport: asked, and after Skip the page names it and says the limit isn\'t certain', () => {
  const page = openPage(state({ report: '0600' }));
  page.paste(PASTE('QZX', 'ATL'));
  assert.match(text(page.ask()), /Unknown airport: QZX/);
  page.skip();
  const shown = text(page.results());
  assert.match(shown, /Time zone of QZX unknown/);
  assert.match(shown, /read with the time of ATL \(GMT-5\), so the limit is not certain/);
  assert.match(shown, /LLBI \(not certain\)/);
  assert.match(text(page.lattCard()), /Time zone of QZX unknown/);
  assert.match(page.results(), /Set time zone/);
});

test('unknown landing airport: named, no local or Zulu time made up', () => {
  const page = openPage(state({ report: '0600' }));
  page.paste(PASTE('ATL', 'QZX'));
  page.skip();
  assert.match(text(page.results()), /Time zone of QZX unknown.*not certain/);
  assert.strictEqual(limitShown(page), '00:00Z');
  assert.strictEqual(page.legs()[0].arrZ, null);
});

test('unknown base and unknown airport typed in by hand are said too', () => {
  const page = openPage(state({ depApt: 'QZX', baseCity: 'QZY', report: '0600' }));
  page.calc();
  assert.match(text(page.results()), /Time zone of QZX unknown.*Time zone of QZY unknown.*It is the base; the time of this device/);
  const same = openPage(state({ depApt: '', baseCity: 'QZY', report: '0600' }));
  same.calc();
  assert.match(text(same.results()), /Time zone of QZY unknown/);
  const none = openPage(state({ baseCity: '', report: '0600' }));
  none.calc();
  assert.match(text(none.results()), /No base city filled in: the table is read with the time of this device/);
});

test('the pilot gives the zone: as an airport with the same time, or as an offset for that date', () => {
  for (const [typed, reportZ] of [['mem', H(12)], ['-6', H(12)], ['UTC-6', H(12)], ['+5:30', 30], ['5.5', 30], ['-3.5', H(9) + 30]]) {
    const page = openPage(state({ report: '0600' }));
    page.paste(PASTE('QZX', 'ATL'));
    page.answer(typed);
    assert.doesNotMatch(text(page.results()), /unknown|not certain/, typed);
    assert.strictEqual(page.calc().reportZ, reportZ, typed);
  }
  const page = openPage(state({ report: '0600' }));
  page.paste(PASTE('QZX', 'ATL'));
  for (const bad of ['', 'QZY', '-600', 'x', '25']) { page.answer(bad); assert.match(page.askError(), /Not understood/, bad); }
});

test('the pilot\'s answer is kept in the saved state; an offset only counts on its own date', () => {
  const page = openPage(state({ report: '0600' }));
  page.paste(PASTE('QZX', 'ATL'));
  page.answer('-6');
  const saved = page.saved();
  const again = openPage(saved);
  assert.strictEqual(again.calc().reportZ, H(12));
  assert.doesNotMatch(text(again.results()), /unknown/);
  const summer = openPage({ ...saved, dutyDate: '2027-07-01' });
  summer.calc();
  assert.match(text(summer.results()), /Time zone of QZX unknown/);
  const like = openPage({ ...saved, dutyDate: '2027-07-01', aptZones: { QZX: { like: 'MEM' } } });
  assert.strictEqual(like.calc().reportZ, H(11));
});

test('a state saved by v2.0.23: the pilot\'s answer in the legs still counts, a table offset is worked out again', () => {
  const page = openPage(state({ depApt: 'QZX', report: '0600', legs: [
    leg('QZX', 'MEM', '0700', '0820', 80, { depZ: 780, arrZ: 800, depOffset: -360, arrOffset: -300 })] }));
  const r = page.calc();
  assert.strictEqual(r.reportZ, H(12));
  assert.deepStrictEqual([page.legs()[0].depZ, page.legs()[0].arrZ, page.legs()[0].arrOffset], [H(13), H(14) + 20, H(-6)]);
  assert.doesNotMatch(text(page.results()), /unknown/);
});

test('a time zone the pilot chose by hand still counts for a base without one', () => {
  const page = openPage(state({ depApt: 'ATL', baseCity: 'QZY', tzMode: 'manual', tzManualZone: 'America/Denver', report: '0600' }));
  assert.strictEqual(page.calc().maxFDP, H(10));                    // 06:00 ATL = 04:00 Denver
  assert.doesNotMatch(text(page.results()), /unknown/);
});

test('the charter airports of the bid packages have a zone', () => {
  for (const [code, zone] of [['BED', 'America/New_York'], ['PTK', 'America/New_York'], ['CLL', 'America/Chicago'], ['CPS', 'America/Chicago']]) assert.strictEqual(airports[code], zone, code);
});
