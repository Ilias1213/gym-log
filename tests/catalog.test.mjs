import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { MUSCLES } from '../js/engine.js';
const root = new URL('..', import.meta.url), list = JSON.parse(readFileSync(new URL('data/exercises.json', root)));
test('every exercise is complete and has a unique id', () => {
  assert.equal(new Set(list.map(x => x.id)).size, list.length);
  for (const x of list) { assert.match(x.id, /^[\w'(),.\-]+$/, x.id); assert.ok(x.name && x.eq && Array.isArray(x.steps), x.id); for (const m of [...x.prim, ...x.sec]) assert.ok(MUSCLES.includes(m), `${x.id} ${m}`); }
});
test('every drawing exists, and none is left over', () => {
  const want = new Set(list.filter(x => x.art).flatMap(x => Array.from({ length: x.artn }, (_, i) => `${x.art}-${i}.webp`))); assert.deepEqual(readdirSync(new URL('img/art', root)).sort(), [...want].sort());
});
test('the credit for the drawings stays visible', () => { for (const f of ['js/main.js', 'README.md', 'LICENSES.md']) assert.match(readFileSync(new URL(f, root), 'utf8'), /exercise data by \[?RepDB \(repdb\.co\)/i, f); });
