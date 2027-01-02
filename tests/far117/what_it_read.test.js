'use strict';

// "What it read": after a paste (and a screenshot, same code) the text stays on the page, can be corrected and read again.

const test = require('node:test');
const assert = require('node:assert');
const { html, openPage, text } = require('./far117_page.js');

const RIGHT = 'Rpt- 0600 09SEP\nDL9001 : ATL-MCO\nDep- 0700 09SEP  Arr- 0830 09SEP  Blk- 1:30\nDL9002 : MCO-LGA\nDep- 1000 09SEP  Arr- 1245 09SEP  Blk- 2:45';
const WRONG = RIGHT.replace('Blk- 2:45', 'Blk- 9:45').replace('0600', '0800');
const card = (p) => p.whole().split('id="f117-read-card"')[1];
const again = (p, text) => { const b = p.el('f117-read-text'); b.value = text; b.fire('input'); p.el('f117-read-again').fire('click'); };

test('nothing read: no card; after a paste: the text and what was found in it', () => {
  const p = openPage({});
  assert.strictEqual(card(p), undefined);
  p.paste(RIGHT);
  assert.match(card(p), /0600 · 9 Sep · ATL · 2 flights/);
  assert.ok(card(p).includes('DL9002 : MCO-LGA'));
  assert.match(card(p), /id="f117-read-again" disabled/);
});

test('corrected and read again gives the same as the right text pasted at once', () => {
  const a = openPage({}), b = openPage({});
  a.paste(WRONG); again(a, RIGHT);
  b.paste(RIGHT);
  const keep = ({ latt, legs, reportRaw, reportMins, depApt, dutyDate, segments }) => ({ latt, legs, reportRaw, reportMins, depApt, dutyDate, segments });
  assert.deepStrictEqual(keep(a.saved()), keep(b.saved()));
  assert.match(a.whole(), /id="f117-latt-block"[^>]*value="1:30"/);           // the first leg's block
});

test('read again with nothing in it that can be read: said, and no old flights or block time left', () => {
  const p = openPage({});
  p.paste(RIGHT); again(p, 'hello');
  assert.match(card(p), /0 flights[^]*No flights found/);
  assert.deepStrictEqual([p.saved().legs.length, p.saved().latt.blockRaw, p.saved().reportRaw], [0, '', '']);
});

test('the text is escaped; the card isn\'t saved; Clear takes it away', () => {
  const p = openPage({});
  p.paste(RIGHT + '\n</textarea><img src=x onerror=alert(1)>');
  assert.ok(!card(p).includes('<img') && card(p).includes('&lt;img'));
  assert.ok(!JSON.stringify(p.saved()).includes('onerror'));
  p.el('f117-reset').fire('click');
  assert.strictEqual(card(p), undefined);
});

test('a screenshot goes the same way', () => {
  assert.match(html, /if \(!r \|\| !r\.data\) return;\s*useReadText\(\(r\.data\.text \|\| ''\)\.trim\(\), root\);/);
});

// ── Folded: the facts, the duties and the warnings show; the text is behind "What it read ›" ──
const seen = (p) => text(card(p).split('id="f117-read-fold"')[0].replace(/<[^>]*$/, ''));          // what is there without a tap
const open = (p) => {
  const c = card(p), a = / id="f117-read-more"[^>]* aria-expanded="(true|false)"/.exec(c)[1] === 'true';
  assert.strictEqual(!/id="f117-read-fold"[^>]* hidden/.test(c), a, 'button and fold agree');
  return a;
};
const tap = (p) => p.el('f117-read-more').fire('click');
const LOST = RIGHT.replace('DL9002 : MCO-LGA', '(R');
const GAP = RIGHT.replace('MCO-LGA', 'DEN-LGA');
const STRAY = RIGHT.replace('DL9002', 'Dep- 0900 09SEP\nDL9002');
const TWO = RIGHT + '\nLAYOVER: LGA\nRpt- 0700 10SEP\nDL9003 : LGA-DTW\nDep- 0800 10SEP  Arr- 1000 10SEP  Blk- 2:00';

test('closed by default, one line: the facts; the text, its words and its buttons are in the fold', () => {
  const p = openPage({});
  p.paste(RIGHT);
  assert.strictEqual(open(p), false);
  assert.match(seen(p), /^.*0600 · 9 Sep · ATL · 2 flights\s*What it read ›\s*$/);
  const fold = card(p).split('id="f117-read-fold"')[1];
  for (const x of ['Check this', 'id="f117-read-text"', 'id="f117-read-again"', 'id="f117-read-undo"']) assert.ok(fold.includes(x), x);
});

test('every warning shows while the text is folded', () => {
  const says = [[LOST, /1 flight without its header/], [GAP, /may be missing between MCO and DEN/], [STRAY, /Not used.*0900/], [TWO, /2 duties/], [TWO, /0600|9 Sep/],
    [RIGHT.replace('Blk- 2:45', 'Blk- 2:45/Turn- 1:00'), /May go on below the text/]];
  for (const [t, say] of says) {
    const p = openPage({});
    p.paste(t);
    assert.strictEqual(open(p), false, String(say));
    assert.match(seen(p), say);
  }
  const p = openPage({});
  p.paste(TWO.replace('Rpt- 0700 10SEP\n', ''));
  p.el('f117-duty-1').fire('click');
  assert.strictEqual(open(p), false);
  assert.match(seen(p), /Its report isn't in the text|Its report isn&#39;t in the text/);
});

test('no report in the text: the facts say so (and have no date: it comes from the report)', () => {
  const p = openPage({});
  p.paste(RIGHT.replace('Rpt- 0600 09SEP\n', ''));
  assert.match(seen(p), /No report · ATL · 2 flights/);
});

test('no flight found: open by itself, and the reason shows also when it is closed', () => {
  const p = openPage({});
  p.paste('hello');
  assert.strictEqual(open(p), true);
  assert.match(seen(p), /No flights found/);
});

test('opening and closing, another duty or another input keep what was typed; Undo takes it back', () => {
  const p = openPage({});
  p.paste(TWO);
  tap(p);
  const b = p.el('f117-read-text');
  b.value = TWO + ' typed'; b.fire('input');
  tap(p); tap(p);
  assert.strictEqual(p.el('f117-read-text'), b, 'the same box: the page isn\'t drawn again');
  p.el('f117-duty-1').fire('click');
  assert.ok(card(p).includes(' typed'));
  assert.strictEqual(open(p), true, 'stays as the pilot left it');
  assert.doesNotMatch(card(p), /id="f117-read-again" disabled/);
});

test('Read again closes it, unless a warning still needs the text', () => {
  for (const [t, stays] of [[RIGHT, false], [TWO, false], [RIGHT.replace('Blk- 2:45', 'Blk- 2:45/Turn- 1:00'), false], [LOST, true], [GAP, true], [STRAY, true], ['hello', true]]) {
    const p = openPage({});
    p.paste(WRONG); tap(p); again(p, t);
    assert.strictEqual(open(p), stays, t);
  }
});
