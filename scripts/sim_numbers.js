#!/usr/bin/env node
'use strict';
// Puts a new file of simulator numbers into index.html (PB.simNumbers): node scripts/sim_numbers.js <file.json>
// Nothing else changes. `npm test` then says whether every factor in it is one the app knows.
const fs = require('node:fs');
const path = require('node:path');
const page = path.join(__dirname, '..', 'index.html'), START = '/* PB.simNumbers: start */', END = '/* PB.simNumbers: end */';
const numbers = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), html = fs.readFileSync(page, 'utf8');
for (const k of ['version', 'months', 'factors', 'weights', 'place', 'need', 'dayChance', 'awardShown', 'legal']) if (!(k in numbers)) throw new Error('not in the file: ' + k);
const a = html.indexOf(START), b = html.indexOf(END);
if (a < 0 || b < a) throw new Error('PB.simNumbers is not in index.html');
const rows = Object.entries(numbers).map(([k, v]) => k !== 'weights' ? JSON.stringify(k) + ':' + JSON.stringify(v)
  : '"weights":{\n' + Object.entries(v).map(([n, w]) => JSON.stringify(n) + ':' + JSON.stringify(w)).join(',\n') + '\n}');
fs.writeFileSync(page, html.slice(0, a) + START + '\nPB.simNumbers = {\n' + rows.join(',\n') + '\n};\n' + html.slice(b));
console.log('PB.simNumbers: version ' + numbers.version + ', ' + numbers.months.join(' and ') + ', ' + Object.keys(numbers.weights).length + ' sets of weights');
