import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAssisted, suggest, liveTargets, plates, weeklySets, DEFAULT_PREFS } from '../js/engine.js';

const DAY = 864e5, NOW = 1e12;
const P = o => ({ ...structuredClone(DEFAULT_PREFS), ...o });
const ex = (o = {}) => ({ name: 'Bench Press', eq: 'barbell', prim: ['chest'], sec: [], ...o });
const db = ex({ name: 'Curl', eq: 'dumbbell' });
const pull = ex({ name: 'Pull-Up', eq: 'body only' });
const asst = ex({ name: 'Assisted Pull-Up', eq: 'machine' });
const item = o => ({ sets: 3, repMin: 8, repMax: 12, step: 0, unit: 'reps', ...o });
const H = (w, reps, o = {}) => ({ date: NOW - 3 * DAY, repMin: 8, repMax: 12, unit: 'reps', sets: reps.map(r => ({ w, r })), ...o });
const S = (history, { prefs, e = ex(), it } = {}) => suggest({ item: item(it), ex: e, history, prefs: P(prefs), now: NOW });
const ws = s => s.sets.map(x => x.w), rs = s => s.sets.map(x => x.r);
const STYLES = ['double', 'linear', 'effort', 'topset'];

test('first time', () => {
  assert.deepEqual(ws(S([])), [null, null, null]);
  assert.deepEqual(ws(S([], { e: pull })), [0, 0, 0]);
});
test('every style progresses after maxed session', () => {
  for (const style of STYLES) {
    const s = S([H(60, [12, 12, 12])], { prefs: { style } });
    assert.equal(s.kind, 'up', style); assert.equal(s.sets[0].w, 62.5, style);
  }
});
test('every style keeps weight mid-range', () => {
  for (const style of STYLES) assert.equal(S([H(60, [9, 8, 8])], { prefs: { style } }).sets[0].w, style === 'linear' ? 62.5 : 60, style);
});
test('linear goes up once all sets reach repMin', () => assert.equal(S([H(60, [8, 8, 8])], { prefs: { style: 'linear' } }).kind, 'up'));
test('topset back-offs are lighter', () => assert.ok(S([H(100, [8, 8, 8])], { prefs: { style: 'topset' } }).sets[1].w < 100));
test('pace', () => {
  const h = [H(100, [15, 15, 15])];
  assert.equal(S(h, { prefs: { pace: 'careful' } }).kind, 'hold');
  assert.equal(S([h[0], h[0]], { prefs: { pace: 'careful' } }).sets[0].w, 102.5);
  assert.equal(S(h, { prefs: { pace: 'steady' } }).sets[0].w, 102.5);
  assert.equal(S(h, { prefs: { pace: 'fast' } }).sets[0].w, 105);
});
test('stall reset / hold', () => {
  const h = Array(3).fill(H(100, [9, 9, 9]));
  assert.equal(S(h).sets[0].w, 90);
  assert.equal(S(h, { prefs: { stall: 'hold' } }).sets[0].w, 100);
  assert.equal(S(h.slice(1)).sets[0].w, 100);
});
test('painful', () => {
  for (const style of STYLES) assert.ok(S([H(100, [12, 12, 12], { hurt: true })], { prefs: { style } }).sets[0].w < 100, style);
  assert.ok(rs(S([H(0, [10, 10, 10], { hurt: true })], { e: pull })).every(r => r < 10));
});
test('gaps of 14, 15 and 35 days', () => {
  const g = d => S([H(100, [12, 12, 12], { date: NOW - d * DAY })]);
  assert.equal(g(14).kind, 'up');
  assert.equal(g(15).kind, 'hold'); assert.equal(g(15).sets[0].w, 100);
  assert.equal(g(35).kind, 'down'); assert.equal(g(35).sets[0].w, 90);
});
test('light dumbbell needs +2 reps before a big jump', () => {
  for (const style of ['double', 'effort', 'topset']) assert.equal(S([H(10, [12, 12, 12])], { e: db, prefs: { style } }).sets[0].w, 10, style);
  assert.equal(S([H(10, [14, 14, 14])], { e: db }).sets[0].w, 12);
  assert.equal(S([H(10, [8, 8, 8])], { e: db, prefs: { style: 'linear' } }).sets[0].w, 10);
});
test('bodyweight and added weight', () => {
  const a = S([H(0, [12, 12, 12])], { e: pull });
  assert.deepEqual(ws(a), [0, 0, 0]); assert.ok(rs(a)[0] > 12);
  assert.equal(S([H(10, [12, 12, 12])], { e: pull }).sets[0].w, 12.5);
});
test('assisted goes down to progress, up when painful', () => {
  assert.equal(S([H(40, [12, 12, 12])], { e: asst }).sets[0].w, 35);
  assert.equal(S([H(40, [12, 12, 12], { hurt: true })], { e: asst }).sets[0].w, 45);
});
test('assisted at zero help still progresses in reps', () => {
  const s = S([H(0, [12, 12, 12])], { e: asst });
  assert.ok(rs(s).some(r => r > 12), JSON.stringify(s));
});
test('light loads are never deloaded to 0 kg', () => {
  assert.ok(S([H(2, [12, 12, 12], { hurt: true })], { e: db }).sets[0].w > 0, 'hurt');
  assert.ok(S([H(2, [12, 12, 12], { date: NOW - 35 * DAY })], { e: db }).sets[0].w > 0, 'gap');
  assert.ok(ws(S([H(2, [10, 10, 10])], { e: db, prefs: { style: 'topset' } })).every(w => w > 0), 'backoff');
});
test('seconds', () => {
  const o = { e: ex({ name: 'Plank', eq: 'body only' }), it: { repMin: 20, repMax: 60, unit: 'sec' } };
  const s = S([H(0, [60, 60, 60], { unit: 'sec' })], o);
  assert.deepEqual(rs(s), [65, 65, 65]); assert.deepEqual(ws(s), [0, 0, 0]);
  assert.equal(S([H(0, [10, 10, 10])], o).kind, 'start');
});
test('changed rep range converts weight', () => {
  const s = S([H(60, [12, 12, 12])], { it: { repMin: 3, repMax: 6 } });
  assert.ok(s.sets[0].w > 60); assert.ok(rs(s).every(r => r >= 3 && r <= 6));
});
test('fewer and more logged sets', () => {
  assert.equal(S([H(100, [12])]).sets.length, 3);
  assert.equal(S([H(100, [12])]).sets[0].w, 100);
  assert.equal(S([H(100, [12, 12, 12, 12, 12])]).sets.length, 3);
});
test('an extra fatigued set does not block progression', () => assert.equal(S([H(100, [12, 12, 12, 9])]).sets[0].w, 102.5));

const entry = (sug, sets, o) => ({ sug: { sets: sug }, sets: sets.map(([w, r]) => ({ w, r })), unit: 'reps', repMin: 8, repMax: 12, ...o });
const three = (w, r) => Array(3).fill({ w, r });
test('liveTargets', () => {
  const t = liveTargets(entry(three(100, 8), [[110, 6], [null, null]]), 2.5, P());
  assert.equal(t[1].w, 110); assert.ok(t[1].r >= 1 && t[1].r < 8);
  assert.deepEqual(liveTargets(entry(three(null, null), [[50, 10], [null, null]]), 2.5, P())[1], { w: 50, r: 10 });
  assert.ok(liveTargets(entry(three(null, null), [[50, 10], [null, null]]), 2.5, P({ style: 'topset' }))[1].w < 50);
  assert.equal(liveTargets(entry(three(60, 8), Array(5).fill([null, null])), 2.5, P()).length, 5);
});
test('liveTargets assisted: more help means not fewer reps', () => {
  const t = liveTargets(entry(three(40, 8), [[50, 8], [null, null]], { assisted: true }), 5, P());
  assert.ok(t[1].r >= 8, `got ${t[1].r}`);
});
test('plates', () => {
  assert.deepEqual(plates(100, 20), [25, 15]); assert.deepEqual(plates(20, 20), []);
  assert.deepEqual(plates(22.5, 20), [1.25]); assert.equal(plates(15, 20), null); assert.equal(plates(21, 20), null);
});
test('weeklySets', () => {
  const find = id => ({ a: ex({ sec: ['triceps'] }), c: ex({ cat: 'cardio' }) })[id];
  const w = (d, id) => ({ start: NOW - d * DAY, entries: [{ exId: id, sets: [1, 2] }] });
  assert.deepEqual(weeklySets([w(1, 'a'), w(8, 'a'), w(1, 'c'), w(1, 'zz')], find, NOW), { chest: 2, triceps: 1 });
});
test('weeklySets with a hostile muscle name stays numeric', () => {
  const m = weeklySets([{ start: NOW, entries: [{ exId: 'a', sets: [1] }] }], () => ex({ prim: ['constructor'] }), NOW);
  assert.equal(m.constructor, 1);
});

test('randomized multi-session simulation', () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const any = a => a[Math.floor(rnd() * a.length)];
  const bad = [];
  for (let run = 0; run < 800; run++) {
    const kind = any(['bar', 'db', 'bw', 'asst', 'sec']);
    const e = { bar: ex(), db, bw: pull, asst, sec: ex({ name: 'Plank', eq: 'body only' }) }[kind];
    const prefs = P({ style: any(STYLES), pace: any(['careful', 'steady', 'fast']), stall: any(['reset', 'hold']), effort: any(['failure', 'last', 'near', 'easy']) });
    const sec = kind === 'sec';
    const [lo, hi] = sec ? [20, 60] : any([[5, 8], [8, 12], [10, 15], [3, 6]]);
    const it = item({ sets: any([1, 3, 4]), repMin: lo, repMax: hi, unit: sec ? 'sec' : 'reps' });
    const step = { bar: 2.5, db: 2, bw: 2.5, asst: 5, sec: 2.5 }[kind];
    const loaded = kind === 'bar' || kind === 'db';
    let power = kind === 'bar' ? 60 + rnd() * 80 : kind === 'db' ? 16 + rnd() * 30 : kind === 'asst' ? 50 : kind === 'bw' ? 8 : 30;
    const p0 = power, history = [], tag = `run ${run} ${kind} ${prefs.style}/${prefs.pace}/${prefs.stall} ${lo}-${hi}x${it.sets}`;
    let prev = null, first = null, last = null, downs = 0;
    for (let k = 0; k < 120; k++) {
      const s = suggest({ item: it, ex: e, history, prefs, now: NOW + k * 3 * DAY });
      assert.equal(s.sets.length, it.sets, tag);
      for (const x of s.sets) {
        if (x.w !== null) assert.ok(Number.isFinite(x.w) && x.w >= 0, `${tag} w=${x.w}`);
        if (k) assert.ok(Number.isInteger(x.r) && x.r >= 1, `${tag} k=${k} r=${x.r}`);
      }
      const w = s.sets[0].w ?? Math.max(step, Math.round(power / (1 + hi / 30) / step) * step);
      if (prev !== null) {
        const d = (w - prev) / step, rise = kind === 'asst' ? -d : d;
        assert.ok(Math.abs(d - Math.round(d)) < 1e-6, `${tag} ${prev}->${w} not whole step`);
        assert.ok(rise <= (prefs.pace === 'fast' ? 2 : 1), `${tag} rose ${rise} steps`);
        if (rise < 0 && k < 60) downs++; // only while the lifter is still gaining
      }
      // capacity: reps (or seconds) possible at this load
      const cap = (x) => sec ? Math.floor(power) : kind === 'bw' ? Math.floor(power - x.w / 3)
        : Math.floor((power / Math.max(1, kind === 'asst' ? 75 - x.w : x.w) - 1) * 30);
      const sets = s.sets.map((t, i) => {
        const x = { w: i && s.sets[0].w === null ? w : t.w ?? w };
        const can = Math.max(0, cap(x)), r = Math.min(can, t.r ?? hi);
        return { w: x.w, r, rir: Math.min(5, can - r) };
      });
      history.unshift({ date: NOW + k * 3 * DAY, sets, repMin: lo, repMax: hi, unit: it.unit });
      const score = [w, sets[0].r];
      first ??= score; last = score; prev = w;
      // lifter gets stronger, then plateaus at a high level
      power = Math.min(power * 1.015, p0 * (kind === 'asst' ? 1.45 : 2.5));
    }
    const better = loaded ? last[0] > first[0] : kind === 'asst' ? last[0] < first[0] : last[1] > first[1] || last[0] > first[0];
    if (!better) bad.push(`${tag} stuck ${first}->${last}`);
    if (downs > 15) bad.push(`${tag} oscillates, ${downs} drops`);
  }
  assert.equal(bad.length, 0, `${bad.length} bad runs:\n${bad.slice(0, 12).join('\n')}`);
});

test('warm-ups never change real targets and climb towards them', () => {
  const real = () => ({ w: null, r: null, done: false }), warm = () => ({ ...real(), warm: true });
  const sug = { sets: [{ w: 100, r: 8 }, { w: 100, r: 7 }] }, base = { sug, unit: 'reps', repMin: 6, repMax: 10 };
  const plain = liveTargets({ ...base, sets: [real(), real()] }, 2.5, DEFAULT_PREFS, 20);
  const mixed = liveTargets({ ...base, sets: [{ ...warm(), w: 40, r: 10, done: true }, warm(), real(), real()] }, 2.5, DEFAULT_PREFS, 20);
  assert.deepEqual(mixed.slice(2), plain);
  assert.deepEqual(mixed.slice(0, 2), [{ w: 40, r: 10 }, { w: 80, r: 3 }]);
  assert.equal(liveTargets({ ...base, sug: { sets: [{ w: 22.5, r: 8 }] }, sets: [warm(), real()] }, 2.5, DEFAULT_PREFS, 20)[0].w, 20); // never below the bar
  assert.equal(liveTargets({ ...base, sug: { sets: [{ w: null, r: null }] }, sets: [warm(), real()] }, 2.5, DEFAULT_PREFS)[0].w, null);
  assert.ok(liveTargets({ ...base, sug: { sets: [{ w: 2, r: 8 }] }, sets: [warm(), warm(), warm(), real()] }, 2, DEFAULT_PREFS).every(t => t.w >= 0));
});
test('warm-ups are not counted as weekly sets', () => {
  const m = weeklySets([{ start: Date.now(), entries: [{ exId: 'a', sets: [{ w: 40, r: 8, warm: true }, { w: 80, r: 8 }] }] }], () => ({ cat: 'strength', prim: ['chest'], sec: ['triceps'] }));
  assert.equal(m.chest, 1); assert.equal(m.triceps, 0.5);
});
test('later sets follow what you really lifted', () => {
  const e = { unit: 'reps', repMin: 6, repMax: 10, sug: { sets: [{ w: 62.5, r: 8 }, { w: 62.5, r: 8 }, { w: 62.5, r: 7 }] }, sets: [{ w: 102.5, r: 8, done: true }, { w: null, r: null }, { w: null, r: null }] };
  assert.deepEqual(liveTargets(e, 2.5, DEFAULT_PREFS).slice(1), [{ w: 102.5, r: 8 }, { w: 102.5, r: 7 }]);
  e.sets[0].r = null; assert.ok(liveTargets(e, 2.5, DEFAULT_PREFS)[1].r >= 1);
});
test('only pull-up and dip machines count the weight as help', () => {
  for (const n of ['Assisted Pull-Up', 'Band Assisted Pull-Up', 'Assisted Chest Dip (kneeling)', 'Machine Assisted Chin-Up']) assert.ok(isAssisted({ name: n, eq: 'machine' }), n);
  for (const n of ['Assisted Sit-Up', 'Cable Assisted Inverse Leg Curl', 'Pull-Ups', 'Triceps Dips']) assert.ok(!isAssisted({ name: n, eq: 'other' }), n);
});
