'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./rotation_page.js');
const { FLOWN, FLOWN_EVEN, PLANNED } = require('./trips.js');

const c = load();
const kinds = (res) => plain(res.days.map((d) => d.legs.map((l) => l.kind)));

test('nothing differs: "No changes", and only then', () => {
  const res = c.against(FLOWN_EVEN, PLANNED);
  assert.deepStrictEqual([res.headline, res.certain, plain(res.missing)], ['No changes', true, []]);
  assert.deepStrictEqual(kinds(res), [['same', 'same', 'same'], ['same', 'same']]);
  // a value one side doesn't have, or a line that wasn't understood: no "No changes"
  const noEdp = c.against(FLOWN_EVEN.replace('  1.33EDP', ''), PLANNED);
  assert.strictEqual(noEdp.headline, 'No changes in what could be compared');
  const edp = noEdp.totals.find((t) => t.key === 'EDP');
  assert.deepStrictEqual([edp.p, edp.f, edp.diff], [93, null, null]);
  assert.match(c.RC.asText(noEdp, { from: 'package' }, { from: 'screenshot', number: '9001', start: '2026-12-01' }, 'x'), /EDP: planned 1:33, flown not on the screenshot/);
  assert.strictEqual(c.against(FLOWN_EVEN.replace('SAV  15.58', '7X7~\nSAV  15.58'), PLANNED).headline, 'No changes in what could be compared');
});

test('the planned report of a later day is release + rest', () => {
  const trip = c.pack(PLANNED).trips[0];
  assert.deepStrictEqual(plain(c.RC.fromPackage(trip, '2026-12-01').days.map((d) => d.report)), [616, 815]);
});

test('M/U gives the scheduled block; without it the scheduled block is unknown, not equal to the flown one', () => {
  const plan = PLANNED.replace('1432*  3.02  1.11', '1446*  3.16  .57');
  const leg = c.against(FLOWN, plan).days[0].legs[0];
  assert.deepStrictEqual([leg.f.blk, leg.f.sched, leg.p.sched, leg.kind], [182, 196, 196, 'moved']);
  assert.deepStrictEqual(plain(leg.time), ['in 0:14 earlier']);
  const none = c.against(FLOWN_EVEN, plan).days[0].legs[0];
  assert.deepStrictEqual([none.f.sched, plain(none.time)], [null, ['in 0:14 earlier']]);
});

test('legs that only moved in time are listed apart', () => {
  const res = c.against(FLOWN_EVEN, PLANNED.replace('1905  ATL  1810  JFK  2024', '1905  ATL  1635  JFK  1849'));
  assert.strictEqual(res.different.length, 0);
  assert.deepStrictEqual(plain(res.moved.map((m) => [m.day, m.leg.time])), [[2, ['out 1:35 later', 'in 1:35 later']]]);
  assert.strictEqual(res.headline, 'Same legs, times moved · release 1:35 later');
});

test('changed, added, removed and deadhead legs', () => {
  let res = c.against(FLOWN_EVEN, PLANNED.replace('1903  ATL  2010  SAV  2107', '1950  ATL  2010  SAV  2107'));
  assert.deepStrictEqual([res.headline, plain(res.different[0].leg.what)], ['1 leg changed', ['flight number']]);
  res = c.against(FLOWN_EVEN, PLANNED.replace('DH  1902', '1902'));
  assert.deepStrictEqual(plain(res.different[0].leg.what), ['now a deadhead']);
  res = c.against(FLOWN_EVEN, PLANNED.replace(/DH {2}1902.*\n/, ''));
  assert.deepStrictEqual([res.headline, kinds(res)[0]], ['1 leg added', ['same', 'added', 'same']]);
  res = c.against(FLOWN_EVEN, PLANNED.replace('1903  ATL', '1960  ATL  1800  ATL  1900  1.00  1.10  739  2\n1903  ATL'));
  assert.deepStrictEqual([res.headline, kinds(res)[0]], ['1 leg removed', ['same', 'same', 'removed', 'same']]);
  res = c.against(FLOWN_EVEN, PLANNED.replace('SAV  2107', 'CHS  2107').replace('SAV  15.58', 'CHS  15.58').replace('SAV  1420', 'CHS  1420'));
  assert.strictEqual(res.headline, '2 legs changed · layover changed');
});

test('a day more, a day less', () => {
  const day3 = `SAV  15.58/HOTEL  NAME  3.59/  9.00  .00CRD  5.53TL
B  1904  SAV  1420  ATL  1525  1.05  2.45  739  2
1905  ATL  1810  JFK  2024  2.14  739  M  6.49/13.00  6.49/12.30  2
JFK  12.00/HOTEL  NAME  3.19/  9.00  .00CRD  3.19TL
C  1906  JFK  1000  ATL  1230  2.30  739  M  3.00/13.00  3.00/12.30  2
2.30/  9.00  .00CRD  2.30TL`;
  const longer = PLANNED.replace(/SAV {2}15\.58[\s\S]*3\.19TL/, day3);
  let res = c.against(FLOWN_EVEN, longer);
  assert.match(res.headline, /^1 leg removed · layover changed · release 16:06 earlier · 1 day shorter$/);
  assert.strictEqual(res.days[2].flown, null);
  const shorter = PLANNED.replace(/SAV {2}15\.58[\s\S]*3\.19TL/, '3.59/  9.00  .00CRD  5.53TL');
  res = c.against(FLOWN_EVEN, shorter);
  assert.match(res.headline, /^2 legs added · layover changed · release 23:17 later · 1 day longer$/);
});

test('a reading that did not work out is said with the result', () => {
  const res = c.against(FLOWN_EVEN.replace('2010 SAV', '2070 SAV'), PLANNED, { ocr: true });
  assert.strictEqual(res.readOk, false);
  assert.notStrictEqual(res.headline, 'No changes');
});

test('a screenshot one character off in a flight number or airport: to check, not a change', () => {
  const misread = FLOWN_EVEN.replace('1903  ATL', '1963  ATL');
  let res = c.against(misread, PLANNED, { ocr: true });
  assert.deepStrictEqual([res.headline, res.different.length, res.check.length], ['1 reading to check with the screenshot', 0, 1]);
  assert.strictEqual(c.against(misread, PLANNED, { ocr: true, checked: true }).headline, '1 leg changed');   // the pilot went over it
  assert.strictEqual(c.against(misread, PLANNED).headline, '1 leg changed');                                 // pasted: exact
  assert.strictEqual(c.against(FLOWN_EVEN.replace('1903  ATL', '1977  ATL'), PLANNED, { ocr: true }).headline, '1 leg changed');
  res = c.against(FLOWN_EVEN.replace(/JFK\.2024/, 'JFX.2024'), PLANNED, { ocr: true });
  assert.deepStrictEqual([res.check.length, res.readOk], [1, false]);
  assert.strictEqual(c.against(FLOWN_EVEN, PLANNED, { ocr: true }).headline, 'No changes');
});

test('the revised line is passed on as a hint', () => {
  assert.strictEqual(c.against(FLOWN, PLANNED).revised, true);
  assert.strictEqual(c.against(FLOWN_EVEN, PLANNED).revised, false);
});

test('the copied result has the facts and no name', () => {
  const r = c.one(FLOWN), plan = c.RC.fromPackage(c.pack(PLANNED).trips[0], r.start), flown = c.RC.fromText(r);
  const text = c.RC.asText(c.RC.compare(plan, flown), plan, flown, 'DEC 2026 NYC 73N CA');
  assert.match(text, /^Rotation 9001, starts 2026-12-01\n/);
  assert.match(text, /EDP: planned 1:33, flown 1:33/);
  assert.ok(!/SAMPLE|EXAMPLE|99999|555123/.test(text));
});

test('finding the original: number and a real start date', () => {
  const dec = c.pack(PLANNED.replace('DEC01  ONLY', 'DEC01-DEC.  15'));                       // Tuesdays 1, 8, 15 Dec
  let f = c.RC.find('9001', '2026-12-08', [dec]);
  assert.strictEqual(f.matches.length, 1);
  f = c.RC.find('9001', '2026-12-09', [dec]);
  assert.deepStrictEqual([f.matches.length, plain(f.otherDates[0].dates)], [0, ['2026-12-01', '2026-12-08', '2026-12-15']]);
  f = c.RC.find('0312', '2026-12-08', [dec]);
  assert.deepStrictEqual([f.matches.length, f.otherDates.length, f.searched.length], [0, 0, 1]);
});

test('EXCPT days of a kept package count', () => {
  const p = c.pack(PLANNED.replace('#9001  TU  EFFECTIVE  DEC01  ONLY', '#9001  EXCPT  TU  EFFECTIVE  DEC01-DEC.  05'));
  assert.deepStrictEqual(plain(c.RC.find('9001', '2026-12-01', [p]).otherDates[0].dates), ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
});

test('two categories with the same number: both, the own one first; CA and FO of one category are one', () => {
  const nyc = c.pack(PLANNED), fo = c.pack(PLANNED, { seat: 'FO' }), atl = c.pack(PLANNED.replace(/JFK/g, 'ATL'), { base: 'ATL' });
  const f = c.RC.find('9001', '2026-12-01', [atl, nyc, fo], { base: 'NYC', equipment: '73N' });
  assert.deepStrictEqual(plain(f.matches.map((m) => [m.pack.base, m.sameCategory])), [['NYC', true], ['ATL', false]]);
});

test('a DEC 31 trip is found in the JAN package', () => {
  const jan = c.pack(PLANNED.replace('TU  EFFECTIVE  DEC01', 'TH  EFFECTIVE  DEC31'), { month: '2027-01', start: '2026-12-31', end: '2027-01-30' });
  assert.strictEqual(c.RC.find('9001', '2026-12-31', [jan]).matches.length, 1);
});
