import { test } from 'node:test'; import assert from 'node:assert/strict';
import { planWarm, liveTargets, DEFAULT_PREFS } from '../js/engine.js'; import { sanitize } from '../js/store.js'; import { when } from '../js/import.js';
const ex = (name, eq, prim, mech = 'compound') => ({ name, eq, prim, sec: [], mech, cat: 'strength' }), bench = ex('Bench Press', 'barbell', ['chest']), fly = ex('Cable Fly', 'cable', ['chest'], 'isolation'), pull = ex('Pull-Up', 'body only', ['lats']);
const plan = (x, w, r, o = {}) => { // the warm-ups you would really see
  const step = o.step || 2.5, floor = x.eq === 'barbell' ? 20 : 0, a = { ex: x, unit: 'reps', top: { w, r }, step, floor, ...o }, n = planWarm(a), real = { w: null, r: null, done: false };
  return liveTargets({ sug: { sets: [{ w, r }] }, unit: 'reps', repMin: r, repMax: r, assisted: /Assisted/.test(x.name), sets: [...Array.from({ length: n }, () => ({ ...real, warm: true })), real] }, step, DEFAULT_PREFS, floor, o.own || 0).slice(0, n).map(t => `${t.w}x${t.r}`).join(' ');
};
test('one warm-up set, at about 70% of the first real set', () => {
  assert.equal(plan(bench, 100, 5), '70x5'); assert.equal(plan(bench, 80, 10), '55x5'); assert.equal(plan(bench, 60, 15), '42.5x5'); assert.equal(plan(fly, 20, 12), '15x5');
});
test('a muscle that already worked is warm, except for a heavy big lift', () => { const seen = new Set(['chest']); assert.equal(plan(bench, 100, 10, { seen }), ''); assert.equal(plan(fly, 20, 5, { seen }), ''); assert.equal(plan(bench, 100, 5, { seen }), '70x5'); assert.equal(plan(bench, 100, 5, { seen, rir: 3 }), ''); });
test('a warm-up never sits next to the real set', () => {
  assert.equal(plan(bench, 20, 8), ''); assert.equal(plan(bench, 30, 8), '20x5'); assert.equal(plan(bench, 22.5, 8), '');
  for (let w = 1; w <= 200; w += 0.5) for (const r of [3, 8, 15]) for (const step of [1, 2, 2.5, 5]) for (const x of [bench, fly]) { const l = plan(x, w, r, { step }).split(' ').filter(Boolean).map(parseFloat); assert.ok(l.length <= 1 && l.every(v => v >= 0 && v <= w * 0.87), `${w} ${r} ${step} ${l}`); }
});
test('pull-ups and assisted machines warm up the easy way round', () => {
  assert.equal(plan(pull, 20, 8, { own: 80 }), '0x5'); assert.equal(plan(pull, 0, 8, { own: 80 }), ''); assert.equal(plan(ex('Push-Up', 'body only', ['chest']), 10, 8), '');
  assert.equal(plan(ex('Assisted Pull-Up', 'machine', ['lats']), 20, 8, { own: 80 }), '37.5x5'); // more help
});
test('your own number of warm-ups still climbs', () => {
  const s = { w: null, r: null, done: false }, go = n => liveTargets({ sug: { sets: [{ w: 100, r: 8 }] }, unit: 'reps', repMin: 6, repMax: 10, sets: [...Array.from({ length: n }, () => ({ ...s, warm: true })), s] }, 2.5, DEFAULT_PREFS, 20).slice(0, n).map(t => t.w);
  assert.deepEqual([go(2), go(3), go(4)], [[50, 75], [40, 60, 80], [40, 55, 70, 85]]);
});
test('no plan without a weight, for timed work or cardio', () => { assert.equal(plan(bench, null, null), ''); assert.equal(planWarm({ ex: bench, unit: 'sec', top: { w: 20, r: 30 }, step: 2.5 }), 0); assert.equal(planWarm({ ex: { ...bench, cat: 'cardio' }, unit: 'reps', top: { w: 20, r: 30 }, step: 2.5 }), 0); });
test('older routines switch to planned warm-ups, your own number stays', () => {
  const r = (v, warm) => sanitize({ v, routines: [{ id: 'r', name: 'R', items: [{ exId: 'a', sets: 3, warm }] }] }).routines[0].items[0].warm;
  assert.deepEqual([r(1, 0), r(1, 2), r(2, 0), r(2, undefined), r(2, 9), r(2, '<b>')], [undefined, 2, 0, undefined, 0, undefined]);
});
test('dates written with numbers only', () => {
  const t = new Date(2026, 11, 24, 17, 5).getTime(), real = Date.now; Date.now = () => new Date(2026, 11, 25).getTime();
  try { for (const s of ['24/12/2026, 17:05', '24/12/2026 17:05', '24.12.2026, 17:05', '12/24/2026, 5:05 PM', '2026/12/24 17:05', '2026-12-24 17:05:00', '24 d\u00e9c. 2026, 17:05', 'Dec 24, 2026, 5:05\u202fPM']) assert.equal(when(s), t, s); assert.equal(when('45/45/2026 10:00'), null); } finally { Date.now = real; }
});
