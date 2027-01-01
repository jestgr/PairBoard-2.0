'use strict';

// Behind the ring of a trip: where it usually goes, as seniority numbers, and the words of the ranking.

const test = require('node:test');
const assert = require('node:assert');
const { between } = require('../mybid/mybid_page.js');

const cat = (more) => Object.assign({ pilots: 100, known: true }, more);
const PB = { sim: { placeOf: (c, rank) => Math.min(0.99, rank / c.pilots) } };
const goesText = new Function('PB', between('function goesText(', '// The ring in front of the trip number') + '\nreturn goesText;')(PB);
const draws = (f) => Array.from({ length: 40 }, (_, i) => f(i)).sort((a, b) => a - b);

test('the middle half of the draws, as seniority numbers', () => {
  assert.strictEqual(goesText(draws((i) => 0.2 + i / 100), cat()), 'Usually goes between 30 and 49 of 100.');
  assert.strictEqual(goesText(draws(() => 0.5), cat()), 'Usually goes around 50 of 100.');
});

test('left over: nobody takes it', () => {
  assert.strictEqual(goesText(draws((i) => (i < 5 ? 0.5 : 1)), cat()), 'Usually left over at the end.');
  assert.strictEqual(goesText(draws((i) => (i < 20 ? 0.5 : 1)), cat()), 'Usually goes after 50 of 100, or is left over.');
});

test('a category without numbers: parts of the list, no made-up ranks', () => {
  assert.strictEqual(goesText(draws((i) => 0.2 + i / 100), cat({ pilots: 200, known: false })), 'Usually goes between 30 % and 49 % of the list.');
});
