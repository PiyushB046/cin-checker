// Runs the checker over real CINs and lists every one it rejects.
// Usage: npm run check:register -- path/to/file-with-cins.txt

import { readFileSync } from 'node:fs';
import { checkIdentifier } from '../src/check.js';

const file = process.argv[2];
if (!file) {
  console.error('Give a file that has one real CIN per line.');
  process.exit(1);
}
const cins = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
const rejected = cins.map((cin) => checkIdentifier(cin)).filter((r) => !r.valid);
console.log(`${cins.length} real CINs checked, ${rejected.length} rejected`);
for (const r of rejected) console.log(r.id, '-', r.problems.join(' '));
