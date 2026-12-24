import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
const { sanitize, safeUrl, importText, exportText, exercise } = await import('../js/store.js');

test('safeUrl', () => {
  for (const u of ['javascript:alert(1)', 'data:text/html,x', 'http://wger.de/a', 'https://evil.com/', 'https://wger.de.evil.com/', 'https://wger.de@evil.com/', '//wger.de/a', null, {}, 5])
    assert.equal(safeUrl(u), '', String(u));
  assert.equal(safeUrl('https://wger.de/a.png'), 'https://wger.de/a.png');
});
test('wrong types', () => {
  for (const x of [null, undefined, 5, 'str', [], true, { prefs: 'x', routines: {}, custom: 'ab', workouts: 'y' }, { routines: [null, 1], workouts: [null, { start: 'x' }] }]) {
    const s = sanitize(x);
    assert.ok(Array.isArray(s.routines) && Array.isArray(s.workouts) && s.active === null);
    assert.equal(s.prefs.style, 'double');
  }
});
test('prototype pollution', () => {
  const s = sanitize(JSON.parse('{"__proto__":{"polluted":1},"prefs":{"__proto__":{"polluted":1},"steps":{"__proto__":{"polluted":1}}},"custom":{"__proto__":{"id":"__proto__"},"a":{"id":"constructor"},"b":{"id":"prototype"}},"routines":[{"id":"__proto__","items":[{"exId":"__proto__"}]}],"lastRoutineId":"constructor"}'));
  assert.equal({}.polluted, undefined);
  assert.deepEqual(Object.keys(s.custom), []);
  assert.notEqual(s.routines[0].id, '__proto__'); assert.equal(s.routines[0].items.length, 0);
  assert.equal(s.lastRoutineId, null);
});
test('HTML strings and urls', () => {
  const x = exercise({ id: 'a', name: '<img src=x onerror=alert(1)>'.repeat(20), pics: ['javascript:alert(1)', 'https://wger.de/p'], video: 'javascript:1', evil: 1 });
  assert.ok(x.name.length <= 80); assert.deepEqual(x.pics, ['https://wger.de/p']); assert.equal(x.video, ''); assert.equal('evil' in x, false);
  assert.equal(exercise({ id: '"><script>' }), null);
});
test('huge arrays and numbers are bounded', () => {
  const big = n => Array(n).fill(0);
  const e = { exId: 'a', sets: big(1000).map(() => ({ w: 1e9, r: 1e9, rir: -4 })) };
  e.sets = e.sets.concat(); e.sets[0] = { w: 50, r: 8 };
  const s = sanitize({ routines: big(500).map(() => ({ items: big(500).map(() => ({ exId: 'a', sets: 1e9, rest: -1, repMin: NaN, repMax: Infinity })) })), workouts: [{ start: 1, end: -5, entries: [e] }] });
  assert.equal(s.routines.length, 100); assert.equal(s.routines[0].items.length, 60);
  const i = s.routines[0].items[0];
  assert.deepEqual([i.sets, i.rest, i.repMin, i.repMax], [3, 120, 6, 10]);
  assert.equal(s.workouts[0].entries[0].sets.length, 1); assert.equal(s.workouts[0].end, 1);
});
test('import / export', () => {
  for (const t of ['nope', '{}', 'null', '{"app":"other"}']) assert.throws(() => importText(t), /backup/);
  importText(JSON.stringify({ app: 'next-set', rules: { maxJump: 99 }, active: { entries: [] }, routines: [{ id: 'r1', name: 'Push', items: [] }] }));
  const out = JSON.parse(exportText());
  assert.equal(out.routines[0].name, 'Push'); assert.equal(out.active, null); assert.equal(out.rules, null);
});
