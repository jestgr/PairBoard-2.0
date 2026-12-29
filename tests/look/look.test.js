'use strict';

// The badge shows the version the code has; white text on the main buttons is readable in light and dark.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('the version badges are filled from PB.version, no number typed into the page', () => {
  assert.strictEqual((html.match(/<span[^>]* data-app-version><\/span>/g) || []).length, 2);
  assert.ok(!/>v\d+\.\d+\.\d+</.test(html));
});

test('white on a main button: at least 4.5:1, also with the pointer on it, in every theme block', () => {
  const fills = [...html.matchAll(/--accent-fill(?:-hover)?:\s*(#[0-9A-F]{6})/gi)].map((m) => m[1]);
  assert.strictEqual(fills.length, 8);
  fills.forEach((f) => assert.ok(contrast('#FFFFFF', f) >= 4.5, f + ' ' + contrast('#FFFFFF', f).toFixed(2)));
  for (const cls of ['.btn--primary {', '.btn-primary {']) {
    const at = html.indexOf(cls);
    assert.match(html.slice(at, at + 120), /background: ?var\(--accent-fill\)/);
  }
});

test('the theme picked by hand is there from the first line of the page; anything else is "system"', () => {
  const src = html.slice(html.indexOf('(function bootTheme()'), html.indexOf('</script>', html.indexOf('(function bootTheme()')));
  assert.ok(html.indexOf('(function bootTheme()') < html.indexOf('<body'), 'before anything is drawn');
  const boot = (stored, dark) => {
    const a = {};
    vm.runInNewContext(src, { localStorage: { getItem: () => stored }, window: { matchMedia: () => ({ matches: dark }) }, document: { documentElement: { setAttribute: (k, v) => { a[k] = v; } } }, JSON });
    return [a['data-theme'], a['data-theme-preference']];
  };
  for (const dark of [true, false]) {
    const sys = [dark ? 'dark' : 'light', 'system'];
    assert.deepStrictEqual(boot('"dark"', dark), ['dark', 'dark']);        // as PB.storage writes it
    assert.deepStrictEqual(boot('"light"', dark), ['light', 'light']);
    for (const other of [null, '"system"', 'dark', '{', '"blue"', '7']) assert.deepStrictEqual(boot(other, dark), sys, String(other));
  }
});
