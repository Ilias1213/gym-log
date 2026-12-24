import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { MUSCLES } from '../js/engine.js';
import { relevance, typos, correct, GROUPS, groupOf } from '../js/finder.js'; import { state } from '../js/store.js'; import * as cat from '../js/catalog.js';
const raw = readFileSync(new URL('../data/exercises.json', import.meta.url), 'utf8'); globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(raw) }); await cat.loadCatalog();
const DAY = 864e5, now = Date.now(), log = (ids, d) => ({ start: now - d * DAY, entries: ids.map(exId => ({ exId, sets: [{ w: 1, r: 8 }] })) }), first = (q, b, k = 1) => cat.smart({ q }, b).list.slice(0, k).map(x => x.id);
test('every muscle belongs to a body part', () => { for (const m of MUSCLES) assert.ok(groupOf(m), m); for (const l of Object.values(GROUPS)) for (const m of l) assert.ok(MUSCLES.includes(m)); });
test('counts typing mistakes, swapped letters as one', () => { assert.equal(typos('seated', 'seadted'), 1); assert.equal(typos('cable', 'cabel'), 1); assert.equal(typos('row', 'row'), 0); assert.ok(typos('bench', 'squat') > 2); });
test('what you do comes first, frequent and recent before rare and old', () => {
  const r = relevance({ workouts: [log(['Low_Cable_Crossover'], 200), ...[2, 5, 9].map(d => log(['ed-0159'], d))], routines: [{ items: [{ exId: 'Shotgun_Row' }] }], find: cat.find });
  assert.ok(r.score(cat.find('ed-0159')) > r.score(cat.find('Low_Cable_Crossover'))); assert.ok(r.yours(cat.find('Shotgun_Row')) && !r.yours(cat.find('Leg_Press')));
  assert.equal(first('cable row', r.score, 2).sort().join(), 'Shotgun_Row,ed-0159'); assert.equal(first('cable row')[0], 'Seated_Cable_Rows');
});
test('new exercises lean to your equipment and focus muscles, away from sore areas', () => {
  const r = relevance({ workouts: [log(['Leg_Press', 'Leverage_Chest_Press'], 1)], routines: [], priority: ['biceps'], find: cat.find, sore: id => (id === 'Hack_Squat' ? ['knees'] : []) });
  assert.ok(r.score(cat.find('Machine_Preacher_Curls')) > r.score(cat.find('Hammer_Curls'))); assert.ok(r.score(cat.find('Hammer_Curls')) > r.score(cat.find('Barbell_Squat'))); assert.ok(r.score(cat.find('Hack_Squat')) < 0);
});
test('typing mistakes still find the exercise', () => {
  for (const [q, id] of [['seadted cable row', 'Seated_Cable_Rows'], ['wide seadted cable row neutral', 'ns-wide-neutral-row'], ['hamer curl', 'Hammer_Curls'], ['lat puldown', 'Wide-Grip_Lat_Pulldown'], ['tricep pushdwon', 'Triceps_Pushdown'], ['leg pres', 'Leg_Press'], ['dumbel shouder press', 'Dumbbell_Shoulder_Press']]) assert.ok(first(q, undefined, 8).includes(id), `${q}: ${first(q, undefined, 8)}`);
  assert.match(cat.smart({ q: 'seadted row' }).note, /seated row/); assert.equal(cat.smart({ q: 'bench press' }).note, '');
  assert.deepEqual(correct(['row', 'bench'], new Map([['bench', 5], ['row', 9]])), ['row', 'bench']);
});
test('too many words fall back on the closest, nonsense stays empty, hostile text is harmless', () => {
  const r = cat.smart({ q: 'barbell curl standing purple' }); assert.ok(r.list.length && /closest/.test(r.note)); assert.equal(cat.smart({ q: 'zzzzqqqq' }).list.length, 0);
  for (const q of ['<img src=x>', '__proto__ constructor', '((((', '\\', '   ', '%%%']) assert.ok(Array.isArray(cat.smart({ q }).list));
});
test('the exact name wins, and body parts filter', () => {
  assert.equal(first('leg press')[0], 'Leg_Press'); assert.equal(first('hack squat')[0], 'Hack_Squat');
  const back = cat.search({ group: 'Back' }); assert.ok(back.length > 100 && back.every(x => x.prim.some(m => GROUPS.Back.includes(m)))); assert.ok(cat.search({ group: 'Back', muscle: 'lats' }).every(x => x.prim.includes('lats'))); assert.equal(cat.search({ group: 'constructor' }).length, 0);
  assert.equal(state.workouts.length, 0);
});
test('short names never give two common exercises the same name', () => { const n = cat.everything().filter(x => x.common || /^Leverage/.test(x.id)).map(x => x.name); assert.deepEqual(n.filter((x, i) => n.indexOf(x) !== i), []); });
