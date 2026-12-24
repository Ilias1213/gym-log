import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { review, applyReview, trend, stuckFor } from '../js/review.js'; import { sanitize } from '../js/store.js';
const db = new Map(JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))).map(x => [x.id, x])), DAY = 864e5, now = Date.now();
const it = (exId, sets = 3) => ({ exId, sets, repMin: 6, repMax: 10, rest: 90, unit: 'reps' });
// one routine, done every `gap` days; lift(k, n) gives the sets for session k (0 = oldest)
function make({ items, n = 10, gap = 2, prefs = {}, lift = (id, k) => ({ w: 50 + k * 1.5, r: 8 }), flags = () => ({}) }) {
  return sanitize({ prefs: { done: true, stall: 'reset', ...prefs }, routines: [{ id: 'r', name: 'R', items }], workouts: Array.from({ length: n }, (_, k) => ({ id: 'w' + k, routineId: 'r', name: 'R', start: now - (n - 1 - k) * gap * DAY - DAY, end: now - (n - 1 - k) * gap * DAY - DAY + 36e5, entries: items.map(i => ({ ...i, ...flags(i.exId, k), sets: Array.from({ length: i.sets }, () => lift(i.exId, k)) })) })) });
}
const run = (state, more = {}) => review({ state, target: 10, find: i => db.get(i), now, sore: () => [], options: id => [...db.values()].filter(x => x.id !== id && x.prim[0] === db.get(id).prim[0]).slice(0, 3),
  history: id => state.workouts.slice().reverse().flatMap(w => w.entries.filter(e => e.exId === id).map(e => ({ ...e, date: w.start }))), ...more });
const curl = 'Hammer_Curls', bench = 'Dumbbell_Bench_Press', fly = 'Dumbbell_Flyes';
test('stays quiet with too little data or after a break', () => {
  assert.deepEqual(run(make({ items: [it(curl, 1)], n: 5 })), []); assert.deepEqual(run(make({ items: [it(curl, 1)], n: 9 })), []);
  const s = make({ items: [it(curl, 1)], n: 12 }); assert.deepEqual(run(s, { now: now + 12 * DAY }), []); assert.deepEqual(run(sanitize({})), []);
});
test('adds a set only when under target, progressing and pain-free', () => {
  const s = make({ items: [it(curl, 2)], n: 12 }), [a] = run(s); assert.equal(a.type, 'add'); assert.equal(a.muscle, 'biceps');
  assert.ok(applyReview(s, a)); assert.equal(s.routines[0].items[0].sets, 3);
  assert.deepEqual(run(make({ items: [it(curl, 4)], n: 14 })).filter(x => x.type === 'add'), []); // about 14 sets a week
  assert.deepEqual(run(make({ items: [it(curl, 2)], n: 12, lift: (i, k) => ({ w: 60 - k * 2, r: 8 }) })).filter(x => x.type === 'add'), []);
  assert.deepEqual(run(make({ items: [it(curl, 2)], n: 12 }), { sore: () => ['elbows'] }).filter(x => x.type === 'add'), []);
  assert.deepEqual(run(make({ items: [it(curl, 2)], n: 12, flags: (i, k) => (k === 11 ? { hurt: true } : {}) })).filter(x => x.type === 'add'), []);
});
test('removes a set only when volume is high and lifts drop', () => {
  const drop = (i, k) => ({ w: 60 - k, r: 8 }), items = [it(bench, 4), it(fly, 4)];
  const s = make({ items, n: 12, lift: drop }), a = run(s).find(x => x.type === 'cut'); assert.ok(a); assert.ok(applyReview(s, a)); assert.equal(s.routines[0].items.reduce((n, i) => n + i.sets, 0), 7);
  assert.ok(!run(make({ items, n: 12 })).some(x => x.type === 'cut')); assert.ok(!run(make({ items: [it(bench, 2)], n: 12, lift: drop })).some(x => x.type === 'cut'));
});
test('swaps when stuck after going lighter, or when it keeps hurting', () => {
  const stuck = (i, k) => (k < 5 ? { w: 50 + k * 2.5, r: 8 } : k < 8 ? { w: 60, r: 8 } : { w: 55, r: 9 });
  const s = make({ items: [it(bench)], n: 14, lift: stuck }), a = run(s)[0]; assert.equal(a.type, 'swap'); assert.ok(a.facts.stuck >= 6); assert.ok(a.options.length > 1);
  assert.ok(applyReview(s, a, a.options[0].id)); assert.equal(s.routines[0].items[0].exId, a.options[0].id); assert.equal(s.routines[0].items[0].sets, 3);
  assert.ok(!run(make({ items: [it(bench)], n: 14 })).some(x => x.type === 'swap'));
  const p = run(make({ items: [it(bench)], n: 12, flags: (i, k) => (k > 8 ? { easy: true } : {}) }))[0]; assert.equal(p.type, 'swap'); assert.equal(p.facts.hurts, 3);
  assert.ok(!run(make({ items: [it(bench)], n: 12, flags: (i, k) => (k === 11 ? { hurt: true } : {}) })).some(x => x.type === 'swap'));
});
test('two a week at most, and a declined one stays quiet for 4 weeks', () => {
  const s = make({ items: [it(curl, 1), it('Triceps_Pushdown', 1), it('Seated_Calf_Raise', 1), it('Lying_Leg_Curls', 1)], n: 12 }), a = run(s); assert.equal(a.length, 2);
  s.checks[a[0].key] = now; const b = run(s); assert.equal(b.length, 1); assert.notEqual(b[0].key, a[0].key);
  s.checks[b[0].key] = now; assert.equal(run(s).length, 0);
  s.checks = { [a[0].key]: now - 8 * DAY }; assert.ok(!run(s).some(x => x.key === a[0].key)); s.checks = { [a[0].key]: now - 29 * DAY }; assert.ok(run(s).some(x => x.key === a[0].key));
});
test('random histories never break it', () => {
  const ids = [curl, bench, fly, 'Pullups', 'Barbell_Squat', 'Plank'], R = Math.random;
  for (let n = 0; n < 400; n++) { const s = make({ items: ids.filter(() => R() < 0.6).map(i => it(i, 1 + Math.floor(R() * 5))), n: Math.floor(R() * 40), gap: 0.5 + R() * 6, prefs: { goal: ['size', 'strength'][n % 2], stall: ['reset', 'hold'][n % 2] }, lift: () => ({ w: Math.floor(R() * 5) * 10, r: 1 + Math.floor(R() * 12) }), flags: () => ({ hurt: R() < 0.1, easy: R() < 0.1 }) }), out = run(s); assert.ok(out.length <= 2); for (const x of out) { applyReview(s, x, x.options?.[0].id); assert.ok(s.routines[0].items.every(i => i.sets >= 1 && i.sets <= 12)); } }
  assert.equal(trend([], now), null); assert.equal(stuckFor([], true), 0);
  assert.deepEqual(sanitize({ checks: { 'add:chest': 5, '__proto__': 1, '<b>': 2 } }).checks, { 'add:chest': 5 });
});
