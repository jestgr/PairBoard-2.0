'use strict';

// The bid package's PDF on the device: one file, in a database of its own.

const test = require('node:test');
const assert = require('node:assert');
const { load, grab, plain } = require('../rotation/rotation_page.js');

const bytes = (...b) => new Uint8Array(b);

test('kept over a reload; a new one takes its place; the bytes only for the package they belong to', async () => {
  const disk = {}, P = () => load({ disk }).PB.pdfStore;
  assert.deepStrictEqual(plain(await P().info()), { ok: true, value: null });
  assert.strictEqual((await P().keep('NOV.pdf', bytes(1, 2, 3))).ok, true);
  assert.deepStrictEqual([...(await P().load('NOV.pdf')).value], [1, 2, 3]);
  await P().keep('DEC.pdf', bytes(4, 5));
  assert.deepStrictEqual(plain((await P().info()).value), { key: 'info', name: 'DEC.pdf', size: 2 });
  assert.deepStrictEqual([...(await P().load('DEC.pdf')).value], [4, 5]);
  assert.deepStrictEqual(plain(await P().load('NOV.pdf')), { ok: true, value: null });
  assert.deepStrictEqual(Object.keys(disk), ['pairboard_pdf']);
  await P().clear();
  assert.strictEqual((await P().info()).value, null);
});

test('storage refused, full or silent: an answer with a reason, never an error', async () => {
  for (const broken of ['open', 'hang']) {
    const P = load({ broken }).PB.pdfStore;
    for (const r of [await P.keep('a', bytes(1)), await P.info(), await P.load('a'), await P.clear()]) {
      assert.strictEqual(r.ok, false, broken);
      assert.ok(r.reason.length > 3);
    }
  }
  assert.deepStrictEqual(plain(await load({ broken: 'full' }).PB.pdfStore.keep('a', bytes(1))), { ok: false, reason: 'the storage is full' });
});

test('import: the old file goes before the trips are saved, the new one comes after all of them; a failure is only said', () => {
  const src = grab('processPDF');
  const order = ['PB.pdfStore.clear()', 'await savePairings()', "key: 'extraXDay'", 'PB.pdfStore.keep(file.name, appState.pdfBytes)', "'Done!'"].map((t) => src.indexOf(t));
  assert.ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1])), String(order));
  assert.ok(!/throw[^\n]*pdfKept|pdfKept[^\n]*throw/.test(src));
});

test('Reset of the pairings deletes it too', () => {
  const src = grab('executeReset');
  assert.match(src, /sel\.pairings \? await PB\.pdfStore\.clear\(\)/);
});
