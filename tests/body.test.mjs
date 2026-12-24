import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { areasOf, worst, suggestFor, AREAS } from '../js/body.js'; import { summary } from '../js/coach.js'; import { DEFAULT_PREFS, DEFAULT_RULES } from '../js/engine.js'; import { sanitize } from '../js/store.js';
const db = new Map(JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))).map(x => [x.id, x]));
const squat = db.get('Barbell_Squat'), item = { sets: 3, repMin: 6, repMax: 10, rest: 120, unit: 'reps' }, DAY = 864e5, now = Date.now();
const day = (d, w, r, more = {}) => ({ date: now - d * DAY, repMin: 6, repMax: 10, unit: 'reps', sets: [0, 1, 2].map(() => ({ w, r })), ...more });
const go = (history, feel) => suggestFor({ item, ex: squat, history, prefs: DEFAULT_PREFS, rules: DEFAULT_RULES, now }, ['knees'], feel);
test('exercises are matched to the areas they load', () => {
  const on = (id, a) => areasOf(db.get(id), AREAS).includes(a);
  for (const id of ['Barbell_Squat', 'Leg_Press', 'Leg_Extensions', 'Dumbbell_Lunges']) assert.ok(on(id, 'knees'), id);
  for (const id of ['Barbell_Bench_Press_-_Medium_Grip', 'Side_Lateral_Raise', 'Standing_Military_Press', 'Dips_-_Triceps_Version']) assert.ok(on(id, 'shoulders'), id);
  for (const id of ['Barbell_Curl', 'Triceps_Pushdown', 'Seated_Calf_Raise']) { assert.ok(!on(id, 'knees'), id); assert.ok(!on(id, 'shoulders'), id); }
  assert.deepEqual(areasOf(squat, []), []);
});
test('weight only goes up on a sore area when you say it feels fine', () => {
  const h = [day(3, 100, 10)], w = f => go(h, f).sets[0];
  assert.equal(w('ok').w, 102.5); assert.deepEqual(w('ask'), { w: 100, r: 10 }); assert.deepEqual(w('some'), { w: 100, r: 8 }); assert.ok(w('bad').w < 100);
  assert.equal(worst(['knees', 'hips'], { knees: 'ok' }), 'ask'); assert.equal(worst(['knees', 'hips'], { knees: 'ok', hips: 'bad' }), 'bad'); assert.equal(worst([], {}), 'ok');
});
test('an easy session is not treated as going backwards, and the return is gradual', () => {
  const h = [day(2, 90, 8, { easy: true }), day(5, 100, 10)];
  assert.deepEqual(go(h, 'ok').sets[0], { w: 100, r: 10 });
  assert.equal(suggestFor({ item, ex: squat, history: h, prefs: DEFAULT_PREFS, rules: DEFAULT_RULES, now }).sets[0].w, 102.5);
  for (const f of ['ok', 'ask', 'some', 'bad']) for (const hist of [[], [day(2, 0, 5)], [day(2, 90, 1, { easy: true })], [day(40, 100, 10)]]) { const s = go(hist, f); assert.equal(s.sets.length, 3); assert.ok(s.reason); for (const x of s.sets) assert.ok(x.w === null || (Number.isFinite(x.w) && x.w >= 0)); }
});
test('coach text holds the answers, the flags and nothing broken', () => {
  const state = sanitize({ prefs: { sore: ['knees', 'nonsense'], done: true }, routines: [{ name: 'Legs', items: [{ exId: 'Barbell_Squat', ...item }] }], workouts: [{ start: now - DAY, end: now - DAY + 36e5, name: 'Legs', entries: [{ exId: 'Barbell_Squat', ...item, easy: true, hurt: true, note: 'felt\nodd', sets: [{ w: 40, r: 5, warm: true }, { w: 100, r: 8 }] }] }] });
  assert.deepEqual(state.prefs.sore, ['knees']);
  const t = summary({ state, answers: [['Do any areas feel uncomfortable?', 'Knees']], question: 'Hi?', name: i => db.get(i).name, find: i => db.get(i), plan: () => go([day(3, 100, 10)], 'ask') });
  for (const x of ['My question: Hi?', 'Knees', 'Barbell Squat: 100kg x 8 [it hurt] [kept easy, sore area] [note: felt odd]', 'app suggests 100kg x 10 next']) assert.ok(t.includes(x), x);
  assert.ok(!/undefined|NaN|null|40kg/.test(t), t);
  assert.ok(summary({ state: sanitize({}), answers: [], question: '', name: String, find: () => null, plan: () => ({ sets: [] }) }).includes('None yet.'));
});
test('every body part is covered and matches something, but never everything', () => {
  const lifts = [...db.values()].filter(x => x.cat === 'strength');
  for (const a of AREAS) { const n = lifts.filter(x => areasOf(x, [a]).length).length; assert.ok(n > 5 && n < lifts.length * 0.6, `${a}: ${n}`); }
  const on = (id, a) => assert.ok(areasOf(db.get(id), [a]).length, `${id} ${a}`), off = (id, a) => assert.ok(!areasOf(db.get(id), [a]).length, `${id} not ${a}`);
  on('Seated_Calf_Raise', 'ankles'); on('Barbell_Bench_Press_-_Medium_Grip', 'chest'); on('Bent_Over_Barbell_Row', 'upper back'); on('Lying_Leg_Curls', 'hamstrings'); on('Crunches', 'abs'); on('Thigh_Adductor', 'groin'); on('Barbell_Curl', 'biceps');
  off('Barbell_Curl', 'ankles'); off('Leg_Press', 'neck'); off('Crunches', 'elbows'); off('Barbell_Bench_Press_-_Medium_Grip', 'calves');
});
test('the exercise list is clean', () => {
  const all = [...db.values()]; assert.ok(all.length > 1800); assert.equal(new Set(JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))).map(x => x.id)).size, all.length);
  for (const x of all) { assert.match(x.id, /^[\w.\-]{1,120}$/); assert.ok(x.name && x.eq && x.cat && Array.isArray(x.prim) && Array.isArray(x.sec), x.id); assert.ok(!/<|gymvisual|https?:/i.test(JSON.stringify(x)), x.id); assert.ok(x.prim.length || x.cat === 'cardio', x.id); assert.ok(!x.alt || (x.alt.length <= 8 && x.alt.every(a => typeof a === 'string' && a)), x.id); }
});
