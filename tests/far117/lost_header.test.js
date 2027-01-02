'use strict';

// Dep / Arr / Blk lines whose flight header wasn't read are a flight of their own: a leg and a segment, its times and block
// are used, its airports are asked for. Never a flight too few: the limit would be too long. Made-up duties.

const test = require('node:test');
const assert = require('node:assert');
const { openPage, text } = require('./far117_page');

const NOW = '2026-12-24T12:00:00Z';
const fill = (p, id, v) => { const e = p.el(id); e.value = v; e.fire('change'); };
const pasted = (t) => { const p = openPage(null, NOW); p.paste(t); return p; };
const CITY = ['ATL', 'MCO', 'LGA', 'BOS', 'MIA', 'DTW', 'MSP', 'ATL'];
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');

// n flights as the reader gives them (two columns run together), from 0600 on; lost: the headers that weren't read, as `left`
function duty(n, lost = [], left = '(R', extra = {}) {
  let out = [];
  for (let i = 0, t = 420; i < n; i++, t += 110) {
    out.push(lost.includes(i) ? left : '&) DL900' + (i + 1) + ' : ' + CITY[i] + '-' + CITY[i + 1]);
    if (!i) out.push('Rpt- 0600 24DEC Apr Rpt-');
    out.push('Dep- ' + hm(t) + ' 24DEC Gate- H1' + i, 'Arr- ' + hm(t + 65) + ' 24DEC Gate- A' + i + ' >', 'Blk- 1:05/Turn- 0:45 Eqp/Ship- 738/377' + i, 'M/U- 00:1' + i);
    if (extra[i]) out.push(extra[i]);
  }
  return out.filter((l) => l !== null).join('\n');
}
const legs = (p) => p.saved().legs.map((l) => l.depApt + '-' + l.arrApt + ' ' + hm(l.depLocal) + ' ' + hm(l.arrLocal) + ' ' + l.blockMins + (l.isDH ? ' DH' : ''));
const fdp = (p) => text(p.results()).match(/Max FDP[^0-9]*(\d+:\d+)/)[1];
const block = (p) => text(p.results()).match(/Total block (\d+:\d+)/)[1];
const card = (p) => text(p.whole().split('id="f117-read-card"')[1].split('<textarea')[0]);

test('the first, a middle and the last header lost: still a leg with its times and block; its takeoff airport is the landing before', () => {
  const full = legs(pasted(duty(3)));
  for (const left of ['(R', '', '= ry', '@ DLZZ', null]) {
    for (const i of [0, 1, 2]) {
      const p = pasted(duty(3, [i], left));
      const want = full.slice();
      want[i] = (i ? CITY[i] : '?') + '-?' + want[i].slice(7);
      assert.deepStrictEqual(legs(p), want, left + ' ' + i);
      assert.strictEqual(p.saved().segments, 3);
      assert.match(card(p), /3 flights.*1 flight without its header: add its airports\./);
      assert.match(text(p.results()), new RegExp('Flight ' + (i + 1) + ', ' + (i ? CITY[i] : '\\?') + '–\\?: airport not read\\. Check it or take it out\\.'));
      assert.ok(!p.ask(), 'no question about a time zone');
    }
  }
});

test('two lost, next to each other and apart; all lost', () => {
  const two = pasted(duty(4, [1, 2]));
  assert.deepStrictEqual(legs(two).map((l) => l.slice(0, 7).trim()), ['ATL-MCO', 'MCO-? 0', '?-? 104', 'BOS-MIA']);
  assert.match(card(two), /4 flights.*2 flights without their headers: add their airports\./);
  const apart = pasted(duty(5, [0, 3]));
  assert.deepStrictEqual([apart.saved().legs.length, apart.saved().segments, apart.saved().legs[3].depApt], [5, 5, 'BOS']);
  const all = pasted(duty(3, [0, 1, 2]));
  assert.deepStrictEqual([all.saved().legs.length, all.saved().segments], [3, 3]);
  assert.match(card(all), /Departure airport not read · 3 flights/);
});

test('the limits are those of the same duty with every header read: 2 to 7 segments', () => {
  for (let n = 2; n <= 7; n++) for (let i = 0; i < n; i++) {
    const good = pasted(duty(n)), p = pasted(duty(n, [i]));
    assert.deepStrictEqual([fdp(p), block(p), p.saved().segments], [fdp(good), block(good), n], n + ' flights, header ' + i);
    // typed in by hand: report, airport and segments only
    const hand = openPage(Object.assign({}, good.saved(), { legs: [], segments: n }), NOW);
    hand.calc();
    assert.strictEqual(fdp(p), fdp(hand));
    // its airports added: nothing differs any more
    if (!i) fill(p, 'f117-leg-depApt-0', CITY[0]);
    fill(p, 'f117-leg-arrApt-' + i, CITY[i + 1]);
    assert.doesNotMatch(text(p.results()), /not read/);
    const noBlockHints = (r) => text(r.results());
    assert.strictEqual(noBlockHints(p), noBlockHints(good));
  }
});

test('filled in: marked, can be changed; the flight after it without a header leaves from there', () => {
  const p = pasted(duty(4, [1, 2]));
  const note = (i) => text(p.whole().split('id="f117-leg-note-' + i + '"')[1].split('</div>')[0].replace(/^[^>]*>/, ''));
  assert.match(note(1), /From MCO: filled in, where the flight before it lands\./);
  assert.match(p.whole(), /id="f117-leg-depApt-1"[^>]*value="MCO"/);
  assert.match(p.whole(), /id="f117-leg-arrApt-1"[^>]*aria-invalid="true"[^>]*value=""/);
  fill(p, 'f117-leg-arrApt-1', 'lga');
  assert.deepStrictEqual(p.saved().legs.map((l) => l.depApt + l.arrApt), ['ATLMCO', 'MCOLGA', 'LGA?', 'BOSMIA']);
  fill(p, 'f117-leg-depApt-2', 'JFK');
  fill(p, 'f117-leg-arrApt-1', 'EWR');
  assert.strictEqual(p.saved().legs[2].depApt, 'JFK', 'what the pilot typed stays');
  const again = openPage(p.saved(), NOW);
  assert.match(again.whole(), /id="f117-leg-arrApt-1"[^>]*value="EWR"/, 'kept after a restart');
});

test('the first header lost: the report\'s airport is not read, no time zone is asked for "?"', () => {
  const p = pasted(duty(2, [0]));
  assert.match(text(p.results()), /Departure airport not read\..*limit is not certain/);
  assert.doesNotMatch(p.results(), /f117-set-zone/);
  fill(p, 'f117-leg-depApt-0', 'ATL');
  assert.strictEqual(p.saved().depApt, 'ATL');
  assert.doesNotMatch(text(p.results()), /not certain|Departure airport/);
});

test('a deadhead without its header is a deadhead, and only that one', () => {
  for (const extra of ['Confirmation # ABC123', 'Deadhead']) {
    for (const i of [0, 1, 2]) {
      const p = pasted(duty(3, [i], '(R', { [i]: extra }));
      assert.deepStrictEqual(p.saved().legs.map((l) => l.isDH), [0, 1, 2].map((k) => k === i), extra + i);
    }
    assert.deepStrictEqual(pasted(duty(3, [1], '(R', { 0: extra })).saved().legs.map((l) => l.isDH), [true, false, false], 'the one before it');
  }
});

test('cut off at the top or the end: what is left of the flight counts, and what is missing is said', () => {
  const all = duty(3).split('\n');
  const from = (word) => all.slice(all.findIndex((l) => l.startsWith(word))).join('\n');
  for (const word of ['Arr-', 'Blk-']) {
    const p = pasted(from(word));
    assert.deepStrictEqual([p.saved().legs.length, p.saved().segments, p.saved().legs[0].blockMins], [3, 3, 65], word);
    assert.match(card(p), /1 flight without its header/);
  }
  const p = pasted('Rpt- 0600 24DEC\n' + from('Arr-'));
  assert.match(text(p.results()), /Flight 1, \?–\?: airport not read, no takeoff time\./);
  assert.match(p.whole(), /id="f117-leg-arr-0"[^>]*value="0805"/);
  const end = pasted(duty(2) + '\n(R\nDep- 1200 24DEC Gate- B2');
  assert.deepStrictEqual([end.saved().legs.length, end.saved().segments, end.saved().legs[2].depApt], [3, 3, 'LGA']);
});

test('times that can\'t be read don\'t lose the flight', () => {
  const p = pasted(duty(3, [1]).replace('Dep- 0850', 'Dep- 0X5O').replace('Arr- 0955', 'Arr- 9955'));
  assert.deepStrictEqual([p.saved().segments, p.saved().legs[1].blockMins], [3, 65]);
  assert.match(text(p.results()), /no times read/);
  // the header before has lost its own landing line: the two flights stay apart
  const q = pasted(duty(3, [1]).replace(/Dep- 0700.*\n/, ''));
  assert.deepStrictEqual(q.saved().legs.map((l) => l.depLocal), [null, 530, 640]);
});

test('no flights that aren\'t there', () => {
  const n = (t, k, why) => { const p = pasted(t); assert.deepStrictEqual([p.saved().legs.length, p.saved().segments], [k, k], why); return p; };
  const details = duty(3), list = 'DL9001 ATL-MCO\nDL9002 MCO-LGA\nDL9003 LGA-BOS\n';
  n(list + details, 3, 'a list above the details');
  n(details + '\n' + details, 6, 'the same as v2.0.40: twice with its headers');
  n(duty(3, [1]) + '\nDep- 0850 24DEC\nArr- 0955 24DEC\nBlk- 1:05', 3, 'the same lines twice');
  n(details + '\nHotel Somewhere 555-1234\nRls- 1230 24DEC\nRpt- 0600 25DEC\nM/U- 00:22\nGate- H11\nBlk- 1:05/Turn- 0:45', 3, 'hotel, report and single lines');
  n('Total Dep- Arr- Blk-\n' + details, 3, 'a heading');
  // the list says which flight it is
  for (const i of [0, 1, 2]) {
    const p = n(list + duty(3, [i]), 3, 'list, header ' + i + ' lost');
    assert.deepStrictEqual(legs(p), legs(pasted(details)));
  }
});

test('a single line that belongs to no flight is said, not dropped without a word', () => {
  const p = pasted(duty(1) + '\nDep- 1200 24DEC\nDL9009 : MCO-LGA\nDep- 1300 24DEC\nArr- 1400 24DEC');
  assert.strictEqual(p.saved().legs.length, 2);
  assert.match(card(p), /Not used, it belongs to no flight: Dep- 1200 24DEC/);
});

test('"Read again" does the same; with the header corrected it is a normal flight', () => {
  const p = pasted(duty(2));
  const again = (t) => { const b = p.el('f117-read-text'); b.value = t; b.fire('input'); p.el('f117-read-again').fire('click'); };
  again(duty(2, [1]));
  assert.match(card(p), /1 flight without its header/);
  assert.strictEqual(p.saved().segments, 2);
  again(duty(2));
  assert.doesNotMatch(card(p), /without/);
  assert.ok(!p.saved().legs.some((l) => l.noHeader));
});

test('"BIk" for "Blk", and a flight number read as letters ("DLO0OL") are read', () => {
  const p = pasted(duty(3).replace(/Blk-/g, 'BIk-').replace('DL9002', 'DLO00L'));
  assert.deepStrictEqual(legs(p), legs(pasted(duty(3))));
  for (const lost of [[], [1]]) assert.deepStrictEqual(legs(pasted(duty(3, lost).replace(/Arr-/g, 'Ar-'))), legs(pasted(duty(3, lost))), '"Ar-" for "Arr-"');
  assert.strictEqual(pasted(duty(2) + '\nTO 1L: SEE-YOU').saved().legs.length, 2);
});
