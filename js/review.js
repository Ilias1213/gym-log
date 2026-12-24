// The routine check: at most two suggestions a week about sets and exercises.
// It only proposes. Nothing changes until you tap Apply.
import { e1rm } from './engine.js';
const DAY = 864e5, WEEK = 7 * DAY;
export const LIMITS = { perWeek: 2, quiet: 28 * DAY, minDays: 20, minWorkouts: 6, high: 20, maxSets: 5, sessionSets: 25, focus: 1.2 };
const MAIN = ['chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'glutes', 'calves'];
const real = e => e.sets.filter(s => !s.warm);
const score = h => h.score ?? Math.max(...h.sets.map(s => (s.w > 0 ? e1rm(s.w, s.r, s.rir || 0) : s.r)));
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

/** 'up', 'flat', 'down', or null when there are too few normal sessions to say. history: newest first. */
export function trend(history, now) {
  const h = history.filter(x => !x.easy && !x.light && !x.hurt && now - x.date < 28 * DAY && x.sets.length).map(score);
  if (h.length < 4) return null;
  const c = avg(h.slice(0, 2)) / avg(h.slice(-2)) - 1;
  return c < -0.03 ? 'down' : c > 0.01 ? 'up' : 'flat';
}
/** Sessions since the last personal best, or 0 if a break or pain explains it. */
export function stuckFor(history, reset) {
  const h = history.filter(x => !x.easy && !x.light && !x.hurt && x.sets.length); if (h.length < 7) return 0;
  const s = h.map(score); let best = h.length - 1;
  for (let i = h.length - 2; i >= 0; i--) if (s[i] > s[best] * 1.005) best = i;
  if (h.slice(0, best).some((x, i) => h[i + 1].date && x.date - h[i + 1].date > 14 * DAY)) return 0;
  const top = x => Math.max(...x.sets.map(y => y.w)), lowered = h.slice(0, best).some(x => top(x) < top(h[best]) * 0.96);
  return best >= (reset && lowered ? 6 : 8) && (!reset || lowered || top(h[best]) === 0) ? best : 0;
}
/**
 * Several exercises stuck at the same time, after 4 weeks without a break. Kept strict on purpose:
 * in a controlled trial an easy week did not add muscle and cost a little strength.
 */
export function tired({ state, find, history, now }) {
  const all = state.workouts, asked = state.checks?.['ease:week'];
  if (!all.length || now - all[0].start < 28 * DAY || now - all.at(-1).start > WEEK || now - (asked ?? -Infinity) < 35 * DAY) return null;
  const recent = all.filter(w => now - w.start < 28 * DAY), t = [now - 28 * DAY, ...recent.map(w => w.start)];
  if (t.some((x, i) => i && x - t[i - 1] >= WEEK)) return null; // already had an easy stretch
  const ids = [...new Set(recent.flatMap(w => w.entries.filter(e => e.unit !== 'sec').map(e => e.exId)))].filter(id => find(id));
  const got = ids.map(id => trend(history(id), now)).filter(Boolean), stuck = got.filter(x => x !== 'up').length;
  return stuck >= 3 && stuck >= got.length * 0.6 && got.includes('down') ? { stuck, of: got.length } : null;
}
/** Average weekly sets per muscle over the last 3 weeks, and the best single week. Helper muscles count half. */
export function volume(workouts, find, now) {
  const w = [{}, {}, {}];
  for (const x of workouts) { const k = Math.floor((now - x.start) / WEEK); if (k < 0 || k > 2) continue; for (const e of x.entries) { const ex = find(e.exId); if (!ex) continue; const n = real(e).length; for (const m of ex.prim) w[k][m] = (Object.hasOwn(w[k], m) ? w[k][m] : 0) + n; for (const m of ex.sec) w[k][m] = (Object.hasOwn(w[k], m) ? w[k][m] : 0) + n / 2; } }
  const get = (o, m) => (Object.hasOwn(o, m) ? o[m] : 0);
  return { avg: m => avg(w.map(o => get(o, m))), max: m => Math.max(...w.map(o => get(o, m))) };
}

/**
 * ctx: { state, target, find, history(exId), sore(exId) -> body parts, options(exId) -> exercises, now }
 * returns [{ key, type: 'add'|'cut'|'swap', exId, routineId?, muscle?, options?, facts }]
 */
export function review({ state, target, find, history, sore, options, now = Date.now() }) {
  const all = state.workouts, checks = state.checks || {}, L = LIMITS;
  if (!all.length || now - all[0].start < L.minDays * DAY || (state.light && now - state.light < 14 * DAY)) return []; // quiet during an easy week and two weeks after
  const recent = all.filter(w => now - w.start < 21 * DAY); if (recent.length < L.minWorkouts || now - all.at(-1).start > 10 * DAY) return [];
  const room = L.perWeek - Object.values(checks).filter(t => now - t < WEEK).length; if (room <= 0) return [];
  const items = state.routines.flatMap(r => r.items.map(it => ({ r, it, ex: find(it.exId) }))).filter(x => x.ex && x.it.unit !== 'sec' && x.ex.cat !== 'stretching' && x.ex.cat !== 'cardio');
  const vol = volume(all, find, now), out = [], touched = new Set(), free = k => !(now - (Object.hasOwn(checks, k) ? checks[k] : -Infinity) < L.quiet);

  const ids = [...new Set(items.map(x => x.it.exId))], own = m => items.filter(x => x.ex.prim.includes(m)), trends = m => [...new Set(own(m).map(x => x.it.exId))].map(id => trend(history(id), now));
  const swap = (id, facts, rank) => { const opts = free('swap:' + id) ? options(id).slice(0, 3) : []; if (!opts.length) return; out.push({ key: 'swap:' + id, type: 'swap', exId: id, options: opts, facts, rank }); find(id).prim.forEach(m => touched.add(m)); };

  // 1. Swap what keeps hurting.
  for (const id of ids) {
    const last = history(id).slice(0, 5), pain = last.filter(x => x.hurt).length, eased = last.filter(x => x.easy || x.hurt).length;
    if (last.length >= 3 && now - last[0].date < 21 * DAY && (pain >= 2 || eased >= 3)) swap(id, { hurts: eased, of: last.length }, 0);
  }

  // 2. Remove a set: a lot of sets and the lifts are going down. Doing less comes before changing the exercise.
  for (const m of MAIN) {
    const t = trends(m).filter(Boolean), down = t.filter(x => x === 'down').length;
    if (touched.has(m) || vol.avg(m) <= L.high || !down || down < t.length / 2) continue;
    touched.add(m); if (!free('cut:' + m)) continue;
    const x = own(m).filter(y => y.it.sets > 2).sort((a, b) => b.it.sets - a.it.sets)[0]; if (!x) continue;
    out.push({ key: 'cut:' + m, type: 'cut', exId: x.it.exId, routineId: x.r.id, muscle: m, facts: { sets: x.it.sets, week: vol.avg(m) }, rank: 1 });
  }

  // 3. Swap what is stuck, even after the weight was lowered.
  for (const id of ids) { if (find(id).prim.some(m => touched.has(m))) continue; const n = stuckFor(history(id), state.prefs.stall === 'reset'); if (n) swap(id, { stuck: n }, 2); }

  // 4. Add a set: under target every week, nothing sore, nothing going down.
  const focus = state.prefs.priority, goalOf = m => target * (focus.includes(m) ? L.focus : 1);
  if (recent.length >= 6) for (const m of [...new Set([...focus, ...MAIN])]) {
    if (touched.has(m) || (state.prefs.goal === 'strength' && !focus.includes(m)) || !free('add:' + m) || vol.max(m) >= goalOf(m)) continue;
    const mine = own(m), t = trends(m); if (!mine.length || !t.some(Boolean) || t.includes('down')) continue;
    if (mine.some(x => sore(x.it.exId).length || history(x.it.exId).slice(0, 4).some(h => h.hurt || h.easy))) continue;
    const x = mine.filter(y => y.it.sets < L.maxSets && y.r.items.reduce((a, i) => a + i.sets, 0) < L.sessionSets).sort((a, b) => (b.ex.mech === 'isolation') - (a.ex.mech === 'isolation') || a.it.sets - b.it.sets)[0]; if (!x) continue;
    out.push({ key: 'add:' + m, type: 'add', exId: x.it.exId, routineId: x.r.id, muscle: m, facts: { sets: x.it.sets, week: vol.avg(m), goal: goalOf(m) }, rank: focus.includes(m) ? 3 : 4 + vol.avg(m) / 100 }); touched.add(m);
  }
  // 5. An easy week instead of picking at single exercises. Pain still comes first.
  const worn = tired({ state, find, history, now });
  if (worn) return [...out.filter(s => s.rank === 0), { key: 'ease:week', type: 'ease', facts: worn, rank: 1 }].slice(0, room);
  return out.sort((a, b) => a.rank - b.rank).slice(0, room);
}

/** Apply one accepted suggestion to the routines. Returns true if something changed. */
export function applyReview(state, s, choice) {
  if (s.type === 'ease') { state.light = new Date().setHours(0, 0, 0, 0) + 7 * DAY; return true; }
  let hit = false;
  for (const r of state.routines) for (const it of r.items) {
    if (it.exId !== s.exId) continue;
    if (s.type === 'swap') { if (!choice || r.items.some(x => x.exId === choice)) continue; it.exId = choice; it.step = 0; hit = true; }
    else if (r.id === s.routineId && !hit) { const n = it.sets + (s.type === 'add' ? 1 : -1); if (n >= 1 && n <= 12) { it.sets = n; hit = true; } }
  }
  return hit;
}
