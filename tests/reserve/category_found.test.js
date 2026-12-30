'use strict';

// The reserve numbers come from the category chart, looked up by base and aircraft: from the file name, else from the PDF
// itself. When they aren't found, the Reserve screen says so.

const test = require('node:test');
const assert = require('node:assert');
const { open, html } = require('./reserve_page.js');

const NOTE = /Your category wasn't found in this bid package/;
const card = (o) => open({ bidPeriodStart: '2026-11-01', bidPeriodEnd: '2026-11-30', bidPeriodDays: 30, ...o }).shown('res-cat-card');

test('a bid package without its category: one line says so', () => {
  assert.match(card({ pdfName: 'x.pdf', categoryALV: '', resGuarantee: '', resRule: '' }), NOTE);
  assert.doesNotMatch(card({ pdfName: 'x.pdf', categoryALV: '76:00', resGuarantee: '74:00', resRule: '3-99-5' }), NOTE);
  assert.doesNotMatch(card({ categoryALV: '', resGuarantee: '', resRule: '' }), NOTE, 'no package, nothing to find');
});

test('import: the PDF\'s first page is read, and the last package\'s numbers are dropped, before the chart is looked up', () => {
  const src = html.slice(html.indexOf('async function processPDF('));
  const at = (s) => { const i = src.indexOf(s); assert.ok(i > 0, s); return i; };
  const lookup = at('parseCategoryChart(');
  assert.ok(at('appState.baseCityCode = headerMeta.cityCode') < lookup);
  assert.ok(at('appState.categoryALV = appState.resGuarantee = appState.resRule') < lookup);
});
