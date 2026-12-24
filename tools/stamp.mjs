// Writes the fingerprint of the app files into sw.js, so phones pick up the new release.
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, sw = readFileSync(root + 'sw.js', 'utf8'), h = createHash('sha256');
const files = sw.match(/SHELL = \[(.*?)\]/)[1].match(/'[^']+'/g).map(f => f.slice(1, -1)).filter(f => f !== 'data/science.json');
for (const f of files) h.update(readFileSync(root + (f === './' ? 'index.html' : f)));
const v = h.digest('hex').slice(0, 12), old = sw.match(/VERSION = '(\w+)'/)[1];
if (process.argv.includes('--check')) { if (v !== old) { console.error('Run: node tools/stamp.mjs'); process.exit(1); } } else { writeFileSync(root + 'sw.js', sw.replace(old, v)); console.log(v); }
