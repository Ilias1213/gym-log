import { test } from 'node:test'; import assert from 'node:assert/strict';
import { usesBody, lifted, power, bodyAt, sinceEasy, easySets, weeklyDays, suggest, DEFAULT_PREFS } from '../js/engine.js';
import { review, tired, applyReview } from '../js/review.js'; import { sanitize } from '../js/store.js'; import { bodyMap, bodyThumb } from '../js/bodymap.js'; import { FRONT, BACK } from '../js/bodyshapes.js'; import { MUSCLES } from '../js/engine.js';
const DAY = 864e5, now = new Date(2026, 11, 24, 12).getTime(), ex = (name, eq = 'other', prim = ['chest'], sec = []) => ({ id: name.replace(/\W/g, ''), name, eq, prim, sec, cat: 'strength', mech: 'compound' });
const pull = ex('Pull-Up', 'body only', ['lats'], ['biceps']), bench = ex('Bench Press', 'barbell', ['chest'], ['triceps']), S = (w, r, n = 3) => Array.from({ length: n }, () => ({ w, r }));

test('body weight only counts where you lift all of it', () => {
  for (const n of ['Pull-Up', 'Pullups', 'Chin-Up', 'Dips - Chest Version', 'Weighted Pull-Up', 'Bench Pull-Ups']) assert.ok(usesBody(ex(n)), n);
  for (const n of ['Jerk Dip Squat', 'Triceps Dips Floor', 'Triceps Dip (between Benches)', 'Assisted Pull-Up', 'Bench Dips', 'Push-Up', 'Bench Press']) assert.ok(!usesBody(ex(n)), n);
  assert.equal(lifted(pull, 10, 70), 80); assert.equal(lifted(ex('Assisted Pull-Up', 'machine'), 20, 70), 50); assert.equal(lifted(bench, 60, 70), 60);
});
test('adding weight to a pull-up is never scored below doing more bodyweight reps', () => {
  assert.ok(power(pull, { w: 10, r: 8 }) > power(pull, { w: 0, r: 10 })); assert.ok(power(pull, { w: 0, r: 9 }, 70) > power(pull, { w: 0, r: 8 }, 70));
  assert.equal(power(bench, { w: 60, r: 1 }, 70), 60); // other lifts ignore body weight
});
test('finds the body weight for a date', () => { const l = [{ t: 100, kg: 70 }, { t: 200, kg: 72 }]; assert.deepEqual([50, 100, 150, 200, 900].map(t => bodyAt(l, t)), [70, 70, 70, 72, 72]); assert.equal(bodyAt([], 5), null); });
test('same pull-up reps with a heavier body is not being stuck', () => {
  const item = { sets: 3, repMin: 5, repMax: 8, step: 0 }, h = kg => [0, 1, 2].map(k => ({ date: now - (k * 3 + 2) * DAY, sets: S(10, 6), repMin: 5, repMax: 8, unit: 'reps', kg: kg[k] })), go = kg => suggest({ item, ex: pull, history: h(kg), prefs: DEFAULT_PREFS, now });
  assert.equal(go([70, 70, 70]).kind, 'down'); assert.equal(go([72, 71, 70]).kind, 'reps');
});
test('days per muscle: two workouts on one day count once, one stray set does not count', () => {
  const find = id => ({ b: bench, p: pull })[id], w = (d, exId, n, h = 0) => ({ start: now - d * DAY + h * 36e5, entries: [{ exId, sets: S(50, 8, n) }] });
  assert.deepEqual(weeklyDays([w(1, 'b', 4), w(1, 'b', 4, 2), w(3, 'p', 3), w(8, 'b', 4)], find, now), { chest: 1, triceps: 1, lats: 1 });
  assert.deepEqual(weeklyDays([w(1, 'b', 1), w(1, 'b', 1, 2)], find, now), { chest: 1 }); // 1 + 1 on the same day
  assert.deepEqual(weeklyDays([w(1, 'b', 1)], find, now), {});
});
test('an easy week is lighter, never compounds, and training picks up where it was', () => {
  const item = { sets: 2, repMin: 6, repMax: 10, step: 0 }, base = { date: now - 9 * DAY, sets: S(60, 8), repMin: 6, repMax: 10 }, light = { date: now - 2 * DAY, sets: S(55, 8, 2), repMin: 6, repMax: 10, light: true }, a = { item, ex: bench, prefs: DEFAULT_PREFS };
  for (const h of [[base], [light, base], [light, light, base]]) assert.deepEqual(easySets({ ...a, history: h }).sets, S(55, 8, 2));
  assert.deepEqual(easySets({ ...a, ex: pull, history: [{ ...base, sets: S(0, 8) }] }).sets, S(0, 6, 2)); assert.equal(easySets({ ...a, history: [] }), null);
  const back = suggest({ ...a, item: { ...item, sets: 3 }, history: sinceEasy([light, base, { ...base, date: base.date - DAY }, { ...base, date: base.date - 2 * DAY }]), now });
  assert.equal(back.sets[0].w, 60); assert.equal(back.kind, 'reps'); // not "stuck", not lowered again
  assert.equal(sinceEasy([base]).length, 1); assert.equal(sinceEasy([light]).length, 1);
});
const names = ['a', 'b', 'c', 'd'], made = (lift, { n = 16, gap = 2, checks = {} } = {}) => sanitize({ checks, routines: [{ id: 'r', name: 'R', items: names.map(exId => ({ exId, sets: 3, repMin: 6, repMax: 10, rest: 90 })) }], workouts: Array.from({ length: n }, (_, k) => ({ start: now - (n - 1 - k) * gap * DAY - DAY, end: now - (n - 1 - k) * gap * DAY, entries: names.map(exId => ({ exId, repMin: 6, repMax: 10, sets: S(...lift(exId, k)) })) })) });
const ctx = state => ({ state, target: 10, now, find: () => bench, sore: () => [], options: () => [], history: id => state.workouts.slice().reverse().flatMap(w => w.entries.filter(e => e.exId === id).map(e => ({ ...e, date: w.start }))) });
const worn = (id, k) => (id === 'a' ? [60 - k, 8] : [60, 8]);
test('an easy week is only offered when several lifts are stuck, one is dropping, and there was no break', () => {
  assert.deepEqual(tired(ctx(made(worn))), { stuck: 4, of: 4 });
  assert.equal(tired(ctx(made(() => [60, 8]))), null); assert.equal(tired(ctx(made((id, k) => [40 + k * 2.5, 8]))), null);
  assert.equal(tired(ctx(made(worn, { n: 10 }))), null); assert.equal(tired(ctx(made(worn, { checks: { 'ease:week': now - 10 * DAY } }))), null);
  const s = made(worn); s.workouts = s.workouts.filter(w => now - w.start < 10 * DAY || now - w.start > 18 * DAY); assert.equal(tired(ctx(s)), null);
});
test('starting one lasts 7 days, leaves routines alone and silences the other checks', () => {
  const s = made(worn), before = JSON.stringify(s.routines), r = review(ctx(s)); assert.deepEqual(r.map(x => x.key), ['ease:week']);
  assert.ok(applyReview(s, r[0])); assert.equal(JSON.stringify(s.routines), before); assert.ok(s.light > Date.now() + 5.9 * DAY && s.light <= Date.now() + 7 * DAY); assert.deepEqual(review({ ...ctx(s), now: Date.now() }), []);
});
test('imported body weights and easy weeks are cleaned', () => {
  const s = sanitize({ body: [{ t: 5, kg: 80 }, { t: 2, kg: 79.5, x: '<img>' }, { t: 3, kg: '<b>' }, { t: 4, kg: 9999 }, null, 'x', { kg: 70 }], light: 9e15, checks: { 'ease:week': 5, 'ease:<b>': 1 } });
  assert.deepEqual(s.body, [{ t: 2, kg: 79.5 }, { t: 5, kg: 80 }]); assert.equal(s.light, 0); assert.deepEqual(s.checks, { 'ease:week': 5 });
  assert.deepEqual(sanitize({ body: 'x', light: 'y' }).body, []); assert.deepEqual(sanitize({}).body, []);
});
test('a hostile backup cannot smuggle in names the app does not know', () => {
  const X = '<img src=x onerror=1>', s = sanitize({ prefs: { priority: [X, 'constructor', '__proto__', 'biceps', 'biceps'] }, custom: { a: { id: 'a', name: X, prim: [X, 'constructor', 'chest', 'chest'], sec: ['toString', '__proto__'] } } });
  assert.deepEqual(s.prefs.priority, ['biceps']); assert.deepEqual(s.custom.a.prim, ['chest']); assert.deepEqual(s.custom.a.sec, []);
});
test('body maps ignore names that are not muscles', () => { for (const m of ['constructor', '__proto__', 'toString', '']) { assert.ok(bodyMap({ [m]: 3 }).startsWith('<')); assert.equal(typeof bodyThumb({ prim: [m], sec: [] }), 'string'); } });
test('every muscle has its own shape, on both sides of the body', () => {
  const xs = d => d.split('M').slice(1).map(p => parseFloat(p));
  for (const m of MUSCLES) { const both = [[FRONT, 362], [BACK, 1084]].filter(([s]) => s[m]); assert.ok(both.length, m); for (const [s, mid] of both) { const x = xs(s[m]); if (m === 'neck') continue; assert.equal(x.filter(v => v < mid).length, x.filter(v => v > mid).length, m); } }
  const all = bodyMap({}, { tap: true }); for (const m of MUSCLES) assert.ok(all.includes(`data-m="${m}"`), m); assert.ok(!bodyMap({}).includes('data-act'));
});
