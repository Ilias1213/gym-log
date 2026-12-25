// Works out the suggested weight and reps. Pure functions: no screen, no storage.
export const MUSCLES = ['chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'traps', 'lower back', 'abductors', 'adductors', 'neck'];
export const DEFAULT_RULES = {
  maxJump: 0.1, deload: 0.1, stallSessions: 3, gapHoldDays: 14, gapReduceDays: 28, weeklySets: 10,
  ranges: {
    size: { compound: [6, 10, 150], isolation: [10, 15, 90] },
    strength: { compound: [3, 6, 180], isolation: [8, 12, 120] },
    both: { compound: [5, 8, 180], isolation: [8, 12, 90] },
  },
};
export const DEFAULT_PREFS = {
  done: false, goal: 'size', style: 'double', effort: 'near', pace: 'steady', stall: 'reset', priority: [], sore: [],
  steps: { barbell: 2.5, dumbbell: 2, cable: 2.5, machine: 5, other: 2.5 },
  bar: 20, sound: true, vibrate: true, notify: false, awake: true, dark: true,
};
export const TARGET_RIR = { failure: 0, last: 1, near: 2, easy: 3 };
const DAY = 864e5, BACKOFF = 0.88;

export const clean = x => Math.round(x * 100) / 100;
export const fmt = x => String(clean(x));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Estimated one-rep max (Epley). `rir` = reps left in the tank. */
export const e1rm = (w, r, rir = 0) => (r + rir <= 1 ? w : w * (1 + (r + rir) / 30));
export const repsAt = (max, w, rir = 0) => Math.floor((max / w - 1) * 30 - rir + 1e-6);

export const isBodyweight = ex => ex.eq === 'body only' || /\b(pull-?ups?|chin-?ups?|dips?)\b/i.test(ex.name) && !/machine|cable|assist|squat/i.test(ex.name + ex.eq);
export const isAssisted = ex => /assisted/i.test(ex.name) && /pull-?up|chin-?up|\bdips?\b/i.test(ex.name); // here the weight is help: less is harder
export const usesBody = ex => /\b(pull-?ups?|chin-?ups?|dips?)\b/i.test(ex.name) && !/machine|cable|assist|squat|floor|bench(es| leg| dip)|elbow|scapula|exercise ball|pulldown/i.test(ex.name + ex.eq); // you lift your whole body
/** What a set really moves. kg = your body weight; without one, a fixed stand-in keeps sessions comparable. */
export const lifted = (ex, w, kg) => (isAssisted(ex) ? Math.max(1, (kg || 75) - w) : usesBody(ex) ? (kg || 75) + w : isBodyweight(ex) ? 50 + w : w);
export const power = (ex, s, kg, rir = 0) => { const l = lifted(ex, s.w, kg); return l > 0 ? e1rm(l, s.r, rir) : s.r; };
/** Body weight on a date: the last one logged before it, or the first one after. log: oldest first. */
export const bodyAt = (log, t) => { let v = log[0]?.kg ?? null; for (const x of log) { if (x.t > t) break; v = x.kg; } return v; };
export function stepFor(ex, item, prefs) {
  if (item.step > 0) return item.step;
  const s = prefs.steps, e = ex.eq;
  return (/barbell|curl bar/.test(e) ? s.barbell : /dumbbell|kettlebell/.test(e) ? s.dumbbell : e === 'cable' ? s.cable : e === 'machine' ? s.machine : s.other) || 2.5;
}
export function defaultsFor(ex, prefs, rules) {
  if (ex.force === 'static' || ex.cat === 'stretching') return { sets: 3, repMin: 20, repMax: 60, rest: 60, unit: 'sec' };
  if (ex.cat === 'cardio') return { sets: 1, repMin: 600, repMax: 1800, rest: 60, unit: 'sec' };
  const kind = ex.mech === 'isolation' ? 'isolation' : 'compound';
  const [repMin, repMax, rest] = (rules.ranges[prefs.goal] || rules.ranges.size)[kind];
  const boost = kind === 'isolation' && ex.prim.some(m => prefs.priority.includes(m));
  return { sets: boost ? 4 : 3, repMin, repMax, rest, unit: 'reps' };
}

/** Lower a weight by a share, staying on weights that exist (whole steps from where you are). */
const drop = (w, share, step, zeroOk = false) => {
  const v = clean(w - Math.max(1, Math.round(w * share / step)) * step);
  return v > 0 ? v : zeroOk ? 0 : clean(w); // the lightest dumbbell can't get lighter
};
const total = s => s.sets.reduce((a, x) => a + x.r, 0);

/**
 * history: newest first, [{date, sets:[{w,r,rir}], hurt, repMin, repMax, unit}]
 * returns {sets:[{w,r}], kind, reason}; w is null when there is nothing to go on yet.
 */
export function suggest({ item, ex, history, prefs, rules = DEFAULT_RULES, now = Date.now() }) {
  const n = item.sets, lo = item.repMin, hi = Math.max(item.repMin, item.repMax);
  const step = stepFor(ex, item, prefs), unit = item.unit || 'reps';
  const secs = unit === 'sec', bw = isBodyweight(ex), assisted = isAssisted(ex);
  const word = secs ? 'seconds' : 'reps', inc = secs ? 5 : 1;
  const fill = (w, reps) => Array.from({ length: n }, (_, i) => ({ w: w === null ? null : clean(w), r: Array.isArray(reps) ? reps[Math.min(i, reps.length - 1)] : reps }));
  const past = history.filter(h => h.sets.some(s => s.r > 0) && (h.unit || 'reps') === unit)
    .map(h => ({ ...h, sets: h.sets.filter(s => s.r > 0) }));

  if (!past.length) {
    const easy = bw || secs;
    return { sets: fill(easy ? 0 : null, null), kind: 'start', reason: easy
      ? `First time: do what you can between ${lo} and ${hi} ${word}. Suggestions start next session.`
      : `First time: pick a weight you can lift about ${hi} times. Suggestions start next session.` };
  }

  const last = past[0], days = Math.floor((now - last.date) / DAY);
  // The weight most sets were done at; the heavier one if tied.
  const count = {}; last.sets.forEach(s => { count[s.w] = (count[s.w] || 0) + 1; });
  const topset = prefs.style === 'topset' && !secs && !assisted && !bw;
  const W = topset ? last.sets[0].w : Object.keys(count).map(Number).sort((a, b) => count[b] - count[a] || b - a)[0];
  const work = last.sets.filter(s => s.w === W);
  const prevReps = Array.from({ length: n }, (_, i) => (last.sets[i] && last.sets[i].w === W ? last.sets[i].r : work[work.length - 1].r));
  const kg = w => (w > 0 ? `${fmt(w)} kg` : secs ? 'this' : 'bodyweight');
  const lighter = share => (assisted ? clean(W + step) : drop(W, share, step, bw));
  const backoffs = (w, r) => Array.from({ length: n }, (_, i) => (i ? { w: drop(w, 1 - BACKOFF, step), r: Math.min(r + 2, hi + 2) } : { w: clean(w), r }));
  const at = (w, reps) => (topset ? backoffs(w, Array.isArray(reps) ? reps[0] : reps) : fill(w, reps));
  const keep = prevReps.map(r => clamp(r, 1, Math.max(hi, r)));

  if (last.hurt) return W > 0
    ? { sets: at(lighter(rules.deload), keep.map(r => Math.min(r, hi))), kind: 'down', reason: 'You marked this as painful last time, so it is lighter today. If pain keeps coming back, see a doctor or physio.' }
    : { sets: fill(W, keep.map(r => Math.max(1, Math.round(r * 0.8)))), kind: 'down', reason: 'You marked this as painful last time, so do less today. If pain keeps coming back, see a doctor or physio.' };
  if (days > rules.gapReduceDays && W > 0) return { sets: at(lighter(rules.deload), keep.map(r => clamp(r, lo, hi))), kind: 'down', reason: `${days} days since last time. Start a bit lighter and build back up.` };
  if (days > rules.gapHoldDays) return { sets: at(W, keep), kind: 'hold', reason: `${days} days since last time. Match your last session before adding more.` };

  // Rep range changed in the routine: convert the weight instead of guessing.
  const changed = last.repMin && (last.repMin !== lo || last.repMax !== hi);
  if (changed && W > 0 && !secs && !bw && !assisted && (prevReps[0] < lo || prevReps[0] > hi)) {
    const max = Math.max(...last.sets.map(s => e1rm(s.w, s.r, s.rir || 0)));
    const mid = Math.round((lo + hi) / 2);
    const w = Math.max(step, clean(W + Math.round((max / (1 + mid / 30) - W) / step) * step));
    return { sets: at(w, clamp(repsAt(max, w), lo, hi)), kind: 'hold', reason: `New rep range. This weight is estimated from your last session.` };
  }

  const canLoad = !((bw || secs || assisted) && W === 0);
  const next = assisted ? Math.max(0, clean(W - step)) : clean(W + step);
  const big = canLoad && !bw && !assisted && step / W > rules.maxJump + 1e-9;
  const bonus = big ? 2 * inc : 0;
  const linear = prefs.style === 'linear';
  const goal = (linear ? lo : hi) + bonus;
  const judged = topset ? s => [s.sets[0]] : s => s.sets.filter(x => x.w === W).slice(0, n);
  const need = topset ? 1 : n;
  const made = s => { const j = judged(s); return j.length >= need && j[0].w === W && j.every(x => x.r >= goal); };

  // How many sessions in a row at this weight without doing more reps than the one before.
  let stuck = 1;
  while (stuck < past.length && !made(last)) {
    const a = past[stuck - 1], b = past[stuck];
    const same = topset ? b.sets[0].w === W : b.sets.some(s => s.w === W) && a.sets.some(s => s.w === W) && Math.max(...b.sets.map(s => s.w)) <= Math.max(...a.sets.map(s => s.w));
    const more = topset ? a.sets[0].r > b.sets[0].r : total(a) > total(b);
    if (!same || more || b.hurt || (last.kg && b.kg && last.kg > b.kg * 1.01)) break; // same reps with a heavier body is progress
    stuck++;
  }
  if (stuck >= rules.stallSessions && W > 0 && prefs.stall === 'reset' && !assisted) {
    const w = drop(W, rules.deload, step, bw);
    if (w > 0 && w < W) return { sets: at(w, linear ? lo : hi), kind: 'down', reason: `${stuck} sessions without progress at ${kg(W)}. Drop to ${kg(w)}, get clean reps, then climb again.` };
  }
  const stuckNote = stuck >= rules.stallSessions ? ` ${stuck} sessions at the same level: try a longer rest before each set.` : '';

  if (prefs.style === 'effort' && W > 0 && !secs && !bw && !assisted) {
    const rir = TARGET_RIR[prefs.effort] ?? 2, first = work[0];
    const max = e1rm(first.w, first.r, first.rir ?? rir), mid = (lo + hi) / 2;
    const cap = prefs.pace === 'fast' ? 2 : 1;
    let k = clamp(Math.round((max / (1 + (mid + rir) / 30) - W) / step), -3, cap);
    if (k > 0 && (step / W > rules.maxJump ? first.r < hi : false)) k = 0;
    if (k > 0 && prefs.pace === 'careful' && first.r < hi) k = 0;
    if (k <= 0 && first.r >= hi && (first.rir ?? rir) >= rir) k = big && first.r < hi + bonus ? 0 : 1;
    if (first.r >= lo && (first.rir ?? rir) >= rir) k = Math.max(k, 0);
    const w = Math.max(Math.min(step, W), clean(W + k * step));
    let r1 = clamp(repsAt(max, w, rir), lo, hi + (big ? bonus : 0));
    if (w === W && (first.rir ?? rir) >= rir) r1 = Math.max(r1, Math.min(first.r + 1, hi + bonus));
    const fade = prevReps.map(r => Math.max(0, prevReps[0] - r));
    const felt = first.rir === undefined || first.rir === null ? '' : ` with ${plural(first.rir, 'rep')} left`;
    return { sets: fill(w, fade.map(f => Math.max(Math.min(lo, r1), r1 - f))), kind: w > W ? 'up' : w < W ? 'down' : 'reps',
      reason: `Last time: ${fmt(W)} kg for ${first.r}${felt}. ${w > W ? 'There is room to go heavier.' : w < W ? 'That was harder than planned, so go lighter.' : 'Same weight, aim for one more rep.'}${w === W ? stuckNote : ''}` };
  }

  const twice = prefs.pace === 'careful';
  if (made(last) && canLoad && !(assisted && W === 0)) {
    if (twice && !(past[1] && made(past[1]))) return { sets: at(W, prevReps), kind: 'hold', reason: `You reached ${goal} ${word}. Do it once more to confirm, then the weight goes up.` };
    const jumps = prefs.pace === 'fast' && !assisted && !big && judged(last).every(s => s.r >= goal + 3) && 2 * step / W <= rules.maxJump ? 2 : 1;
    const w = assisted ? next : clean(W + jumps * step);
    const reps = linear || assisted || secs ? lo : bw ? prevReps.map(r => (last.kg ? clamp(repsAt(e1rm(last.kg + W, r), last.kg + w), lo, hi) : Math.max(lo, r - 2))) : prevReps.map(r => clamp(repsAt(e1rm(W, r), w), lo, hi));
    return { sets: at(w, reps), kind: 'up', reason: `You reached ${goal} ${word} at ${fmt(W)} kg. ${assisted ? `Take ${fmt(W - w)} kg of help off.` : `Add ${fmt(w - W)} kg.`}` };
  }

  // Not there yet: more reps at the same weight.
  const best = Math.max(...judged(last).map(s => s.r));
  if (canLoad && !assisted && W > step && best < lo - 1 && !secs) {
    const w = drop(W, rules.deload, step, bw);
    if (w > 0 && w < W) return { sets: at(w, lo), kind: 'down', reason: `${plural(best, 'rep')} at ${kg(W)} is under your range of ${lo} to ${hi}. Go lighter.` };
  }
  const ceil = canLoad ? goal : Math.max(goal, ...prevReps.map(r => r + inc));
  let moved = false;
  const reps = prevReps.map(r => {
    if (r >= ceil) return Math.min(r, Math.max(ceil, r));
    if (linear && canLoad) return Math.max(goal, r);
    if (twice && moved) return r;
    moved = true;
    return Math.min(r + inc, ceil);
  });
  const sets = at(W, reps);
  const why = linear && canLoad ? `Get ${goal} ${word} on every set at ${kg(W)}, then the weight goes up.`
    : big && prevReps.every(r => r >= hi) ? `The next weight is a big jump (${fmt(step)} kg). Reach ${goal} ${word} first.`
    : canLoad ? `Same weight, more ${word}. ${topset ? 'When your top set hits' : 'When every set hits'} ${goal}, the weight goes up.`
    : `Beat last time by ${secs ? '5 seconds' : 'a rep'}${twice ? ' on one set' : ' per set'}.`;
  return { sets, kind: 'reps', reason: why + stuckNote };
}

/** History without easy weeks: pick up from the last normal session, with a clean slate for "stuck". Newest first. */
export function sinceEasy(h) {
  const i = h.findIndex(x => x.light); if (i < 0) return h;
  const base = h.slice(i).find(x => !x.light); if (!base) return h;
  return i ? [...h.slice(0, i), base] : [{ ...base, date: h[0].date }];
}
/** An easy week session: about 10% lighter than the last normal one, or fewer reps when there is no weight to lower. */
export function easySets({ item, ex, history, prefs, rules = DEFAULT_RULES }) {
  const last = history.find(h => !h.light && (h.unit || 'reps') === (item.unit || 'reps') && h.sets.some(s => s.r > 0)); if (!last) return null;
  const step = stepFor(ex, item, prefs), done = last.sets.filter(s => s.r > 0);
  const sets = Array.from({ length: item.sets }, (_, i) => {
    const x = done[Math.min(i, done.length - 1)], w = isAssisted(ex) ? clean(x.w + step) : x.w > 0 ? drop(x.w, rules.deload, step, isBodyweight(ex)) : x.w;
    return { w, r: w !== x.w ? x.r : Math.max(1, Math.round(x.r * 0.75)) };
  });
  return { sets, kind: 'easy', reason: 'Easy week: lighter on purpose. Stop about 3 reps before failure.' };
}

// Warm-ups by how many there are: share of the first real set, and reps. Lighter and longer first, heavier and shorter last.
const RAMP = { 1: [[0.7, 5]], 2: [[0.5, 8], [0.75, 4]], 3: [[0.4, 8], [0.6, 5], [0.8, 3]], 4: [[0.4, 8], [0.55, 5], [0.7, 3], [0.85, 2]] };
/** One warm-up weight. `own` is the body weight that counts in the lift: added to it for pull-ups, helped by the machine when assisted. */
function warmWeight(goal, share, step, floor, own, assisted) {
  if (assisted) return clean(Math.max(goal, goal + Math.round(Math.max(0, own - goal) * (1 - share) / step) * step));
  if (own) return clean(Math.max(0, goal - Math.round((own + goal) * (1 - share) / step) * step));
  return clean(goal <= floor ? goal : Math.max(floor, goal - Math.round(goal * (1 - share) / step) * step, 0));
}
/**
 * Whether an exercise gets its one warm-up set. Muscles that already worked today are warm, so there only heavy big lifts get one.
 * seen = muscles trained earlier in this workout, own = body weight that counts in the lift (0 for most exercises).
 */
export function planWarm({ ex, unit, top, seen = new Set(), rir = 0, step, floor = 0, own = 0 }) {
  const goal = top?.w, assisted = isAssisted(ex);
  if (unit === 'sec' || !goal || !top.r || ex.cat === 'stretching' || ex.cat === 'cardio' || (isBodyweight(ex) && !own)) return 0;
  const reps = top.r + rir, heavy = reps <= 7, warm = ex.prim.some(m => seen.has(m)); // 7 reps to failure is about 80% of your best single
  if (warm && !(heavy && ex.mech !== 'isolation')) return 0;
  const w = warmWeight(goal, RAMP[1][0][0], step, floor, own, assisted); // with little weight it can land on the real set: then skip it
  return (assisted ? w > goal : own ? w < goal : w <= goal * 0.87) ? 1 : 0;
}

/** Targets for the sets still to do, adjusted to what was really lifted so far. */
export function liveTargets(entry, step, prefs, floor = 0, own = 0) {
  const out = []; let from = null, i = -1; // i counts real sets only: warm-ups never affect them
  entry.sets.forEach(s => {
    if (s.warm) { out.push(null); return; }
    i++;
    const plan = entry.sug.sets[i] || entry.sug.sets[entry.sug.sets.length - 1] || { w: null, r: null };
    let t = { w: plan.w, r: plan.r };
    if (from) {
      if (plan.w === null) {
        const back = prefs.style === 'topset' && from.i === 0 && from.w > 0;
        t = back ? { w: drop(from.w, 1 - BACKOFF, step), r: from.r ? from.r + 2 : null } : { w: from.w, r: from.r };
      } else if (from.plan.w !== null && from.w !== from.plan.w) {
        const w = clean(Math.max(0, plan.w + (from.w - from.plan.w)));
        const r = plan.w > 0 && w > 0 && plan.r && entry.unit !== 'sec' && !entry.assisted ? clamp(repsAt(e1rm(plan.w, plan.r), w), 1, Math.max(entry.repMax, plan.r) + 5) : plan.r;
        // Follow the reps you really got; fall back on an estimate if only the weight is known.
        t = { w, r: from.got && plan.r && from.plan.r ? clamp(from.got + plan.r - from.plan.r, 1, Math.max(entry.repMax, plan.r, from.got) + 5) : r };
      } else if (plan.r === null && from.r) t.r = from.r;
    }
    out.push(t);
    if (s.w !== null) from = { i, w: s.w, r: s.r ?? (from && from.r), got: s.r, plan };
    else if (s.r !== null && from) from = { ...from, r: s.r, got: s.r };
  });
  // Warm-ups climb towards the first real set, for fewer reps each time.
  const k = entry.sets.findIndex(s => !s.warm), goal = k < 0 ? null : entry.sets[k].w ?? out[k].w, count = entry.sets.filter(s => s.warm).length;
  let j = 0;
  return out.map(t => {
    if (t) return t;
    j++;
    const [share, reps] = RAMP[Math.min(4, count)][Math.min(4, j) - 1], r = entry.unit === 'sec' ? 20 : reps;
    return { w: goal === null ? null : warmWeight(goal, share, step, floor, own, entry.assisted), r };
  });
}

/** Plates for one side of a barbell, or null if the weight can't be loaded exactly. */
export function plates(weight, bar) {
  let side = clean((weight - bar) / 2); const out = [];
  if (side < 0) return null;
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-9) { out.push(p); side = clean(side - p); }
  return side > 0.001 ? null : out;
}

/** Sets per muscle for a list of { exId, n }. Helper muscles count as half. */
export function countSets(list, find) {
  const m = {}, add = (k, v) => { m[k] = (Object.hasOwn(m, k) ? m[k] : 0) + v; };
  for (const { exId, n } of list) { const ex = find(exId); if (!ex || ex.cat === 'stretching' || ex.cat === 'cardio') continue; ex.prim.forEach(p => add(p, n)); ex.sec.forEach(p => add(p, n / 2)); }
  return m;
}
/** On how many of the last 7 days each muscle got at least 2 sets. Helper muscles count as half. */
export function weeklyDays(workouts, find, now = Date.now()) {
  const days = new Map(), out = {};
  for (const w of workouts) if (now - w.start < 7 * DAY) { const k = new Date(w.start).toDateString(); days.set(k, [...(days.get(k) || []), ...w.entries.map(e => ({ exId: e.exId, n: e.sets.filter(s => !s.warm).length }))]); }
  for (const list of days.values()) hits(countSets(list, find), out);
  return out;
}
export const hits = (m, out = {}) => { for (const k in m) if (m[k] >= 2) out[k] = (Object.hasOwn(out, k) ? out[k] : 0) + 1; return out; };
export function weeklySets(workouts, find, now = Date.now()) {
  const m = {};
  for (const w of workouts) if (now - w.start < 7 * DAY) for (const e of w.entries) {
    const ex = find(e.exId), sets = e.sets.filter(s => !s.warm).length; if (!ex || ex.cat === 'stretching' || ex.cat === 'cardio') continue;
    for (const p of ex.prim) m[p] = (Object.hasOwn(m, p) ? m[p] : 0) + sets;
    for (const s of ex.sec) m[s] = (Object.hasOwn(m, s) ? m[s] : 0) + sets / 2;
  }
  return m;
}
