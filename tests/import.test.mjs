import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { parseCSV, when, readExport, match, rangeFrom, ALIASES } from '../js/import.js';
const list = JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url)));
const H = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n';
test('dates in every format the apps use', () => {
  const t = new Date(2024, 11, 22, 18, 30).getTime();
  for (const s of ['22 Dec 2024, 18:30', 'Dec 22, 2024, 6:30 PM', '2024-12-22 18:30:00', '2024-12-22T18:30', '22 déc. 2024, 18:30']) assert.equal(when(s), t, s);
  assert.equal(when('5 Jan 2025, 12:05 AM'), new Date(2025, 0, 5, 0, 5).getTime()); for (const s of ['', 'hello', '99', null]) assert.equal(when(s), null);
});
test('reads a Hevy file: warm-ups, drop sets, supersets, notes with commas', () => {
  const f = H + '"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Bench Press (Barbell)",,"felt ""good"", yes",0,"warmup",40,10,,,\n"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Bench Press (Barbell)",,"",1,"normal",62.5,8,,,8\n"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Hammer Curl (Dumbbell)",0,"",0,"normal",14,12,,,\n"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Triceps Rope Pushdown",0,"",0,"dropset",20,15,,,\n"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Plank",,"",0,"normal",,,,60,\n"Push, heavy","22 Dec 2024, 18:30","22 Dec 2024, 19:40","","Running",,"",0,"normal",,,5,,\n';
  const x = readExport(f), [w] = x.workouts; assert.equal(x.source, 'Hevy'); assert.equal(w.name, 'Push, heavy'); assert.equal((w.end - w.start) / 6e4, 70); assert.equal(w.entries.length, 4); assert.equal(x.skipped, 1);
  assert.deepEqual(w.entries[0].sets, [{ w: 40, r: 10, warm: true }, { w: 62.5, r: 8, rir: 2 }]); assert.equal(w.entries[0].note, 'felt "good", yes'); assert.deepEqual(w.entries.map(e => !!e.link), [false, true, false, false]); assert.equal(w.entries[2].sets[0].drop, true); assert.deepEqual([w.entries[3].unit, w.entries[3].sets[0].r], ['sec', 60]);
  assert.equal(readExport(H.replace('weight_kg', 'weight_lbs') + 'A,"22 Dec 2024, 18:30",,,Squat (Barbell),,,0,normal,225,5,,,\n').workouts[0].entries[0].sets[0].w, 102);
});
test('reads Strong and FitNotes files', () => {
  const s = readExport('Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes;RPE\n2024-01-05 18:04:11;Legs;1h 10m;Squat (Barbell);W;60;5;0;0;;;\n2024-01-05 18:04:11;Legs;1h 10m;Squat (Barbell);1;100;5;0;0;;;\n2024-01-05 18:04:11;Legs;1h 10m;Squat (Barbell);Rest Timer;;;;180;;;\n');
  assert.equal(s.source, 'Strong'); assert.equal(s.unsure, true); assert.equal((s.workouts[0].end - s.workouts[0].start) / 6e4, 70); assert.deepEqual(s.workouts[0].entries[0].sets, [{ w: 60, r: 5, warm: true }, { w: 100, r: 5 }]);
  const n = readExport('Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment\n2024-01-05,Flat Barbell Bench Press,Chest,80.0,kgs,5,,,,ok\n'); assert.equal(n.source, 'FitNotes'); assert.equal(n.workouts[0].entries[0].sets[0].w, 80);
});
test('bad files give a clear message instead of breaking', () => {
  for (const f of ['', 'hello', '{"app":1}', 'a,b\n1,2', H, H + 'x,notadate,,,Y,,,0,normal,1,1,,,\n']) assert.throws(() => readExport(f), /export|No sets/); assert.deepEqual(parseCSV('a,b\n"x\ny",2'), [{ a: 'x\ny', b: '2' }]);
});
test('names are matched to real exercises, and doubtful ones are flagged', () => {
  for (const [k, id] of ALIASES) assert.ok(list.some(x => x.id === id), `${k} -> ${id}`);
  for (const [n, id] of [['Bench Press (Barbell)', 'Barbell_Bench_Press_-_Medium_Grip'], ['Lat Pulldown (Cable)', 'Wide-Grip_Lat_Pulldown'], ['Bicep Curl (Dumbbell)', 'Dumbbell_Bicep_Curl'], ['Triceps Rope Pushdown', 'Triceps_Pushdown_-_Rope_Attachment'], ['Lateral Raise (Cable)', 'ed-0178'], ['Leg Press (Machine)', 'Leg_Press']]) assert.deepEqual(match(n, list), { id, sure: true }, n);
  assert.equal(match('My secret zercher thing', list).id, null); assert.equal(match('Reverse Curl (Barbell)', list).id, 'Reverse_Barbell_Curl');
  assert.deepEqual(rangeFrom([8, 9, 8], { repMin: 6, repMax: 10 }), [6, 10]); assert.deepEqual(rangeFrom([20, 20, 18], { repMin: 6, repMax: 10 }), [18, 22]);
});
