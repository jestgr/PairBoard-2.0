'use strict';

// "What it read": after a paste (and a screenshot, same code) the text stays on the page, can be corrected and read again.

const test = require('node:test');
const assert = require('node:assert');
const { html, openPage } = require('./far117_page.js');

const RIGHT = 'Rpt- 0600 09SEP\nDL9001 : ATL-MCO\nDep- 0700 09SEP  Arr- 0830 09SEP  Blk- 1:30\nDL9002 : MCO-LGA\nDep- 1000 09SEP  Arr- 1245 09SEP  Blk- 2:45';
const WRONG = RIGHT.replace('Blk- 2:45', 'Blk- 9:45').replace('0600', '0800');
const card = (p) => p.whole().split('id="f117-read-card"')[1];
const again = (p, text) => { const b = p.el('f117-read-text'); b.value = text; b.fire('input'); p.el('f117-read-again').fire('click'); };

test('nothing read: no card; after a paste: the text and what was found in it', () => {
  const p = openPage({});
  assert.strictEqual(card(p), undefined);
  p.paste(RIGHT);
  assert.match(card(p), /Report 0600 · Date \d{4}-09-09 · From ATL · 2 flights/);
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

test('the text is escaped; the card isn\'t saved; Hide takes it away', () => {
  const p = openPage({});
  p.paste(RIGHT + '\n</textarea><img src=x onerror=alert(1)>');
  assert.ok(!card(p).includes('<img') && card(p).includes('&lt;img'));
  assert.ok(!JSON.stringify(p.saved()).includes('onerror'));
  p.el('f117-read-hide').fire('click');
  assert.strictEqual(card(p), undefined);
});

test('a screenshot goes the same way', () => {
  assert.match(html, /if \(!r \|\| !r\.data\) return;\s*useReadText\(\(r\.data\.text \|\| ''\)\.trim\(\), root\);/);
});
