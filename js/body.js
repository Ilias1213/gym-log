// Areas that bother you: which exercises load them, and what that does to today's suggestion.
import { suggest, clean } from './engine.js';
export const BODY = {
  'Upper body': ['neck', 'shoulders', 'chest', 'upper back', 'biceps', 'triceps', 'elbows', 'forearms', 'wrists', 'hands'],
  Core: ['abs', 'lower back'],
  Legs: ['hips', 'groin', 'glutes', 'front thighs', 'hamstrings', 'knees', 'calves', 'shins', 'ankles', 'feet'],
};
export const AREAS = Object.values(BODY).flat();
const has = (x, ...m) => x.prim.some(p => m.includes(p)), any = (x, ...m) => has(x, ...m) || x.sec.some(p => m.includes(p));
const legs = n => /squat|lunge|leg press|step.?up|jump|sprint|\brun|skip|hop\b|bound/.test(n);
const LOADS = {
  neck: (x, n) => has(x, 'neck', 'traps') || /shrug|upright|behind.*neck/.test(n),
  shoulders: (x, n) => has(x, 'shoulders', 'chest') || any(x, 'shoulders') || /bench press|overhead|\bdips?\b|upright|pullover|skull/.test(n),
  chest: (x, n) => any(x, 'chest') || /bench press|push-?up|\bdips?\b|pullover/.test(n),
  'upper back': (x, n) => any(x, 'middle back', 'traps') || has(x, 'lats') || /\brow|deadlift|shrug/.test(n),
  biceps: (x, n) => any(x, 'biceps') || /\brow|pull-?up|chin-?up|pulldown/.test(n),
  triceps: x => any(x, 'triceps'),
  elbows: x => has(x, 'triceps', 'biceps', 'forearms') || any(x, 'triceps', 'biceps'),
  forearms: (x, n) => any(x, 'forearms') || has(x, 'biceps') || /\brow|deadlift|pull-?up|chin-?up|shrug|farmer/.test(n),
  wrists: (x, n) => any(x, 'forearms') || /push-?up|wrist|\bclean\b|snatch|front squat|barbell curl|bench press/.test(n),
  hands: (x, n) => any(x, 'forearms') || has(x, 'biceps', 'lats', 'middle back', 'traps') || /deadlift|push-?up|hanging|farmer/.test(n),
  abs: (x, n) => any(x, 'abdominals') || /sit-?up|crunch|plank|rollout|leg raise/.test(n),
  'lower back': (x, n) => any(x, 'lower back') || /deadlift|good morning|bent.over|barbell.*squat|t-bar/.test(n),
  hips: (x, n) => any(x, 'glutes', 'adductors', 'abductors') || /squat|lunge|deadlift|hip|leg press|leg raise/.test(n),
  groin: (x, n) => any(x, 'adductors') || /squat|lunge|sumo/.test(n),
  glutes: (x, n) => any(x, 'glutes') || /deadlift|hip thrust/.test(n) || legs(n),
  'front thighs': (x, n) => any(x, 'quadriceps') || legs(n),
  hamstrings: (x, n) => any(x, 'hamstrings') || /deadlift|leg curl|good morning/.test(n),
  knees: (x, n) => any(x, 'quadriceps') || /leg extension/.test(n) || legs(n),
  calves: (x, n) => any(x, 'calves') || legs(n),
  shins: (x, n) => has(x, 'calves') || /jump|sprint|\brun|skip|hop\b|bound/.test(n),
  ankles: (x, n) => has(x, 'calves') || legs(n),
  feet: (x, n) => has(x, 'calves') || legs(n),
};
export const areasOf = (ex, sore) => (ex.cat === 'stretching' ? [] : sore.filter(a => LOADS[a]?.(ex, ex.name.toLowerCase())));
export const listed = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const ORDER = { ok: 0, ask: 1, some: 2, bad: 3 };
/** The most cautious answer among the areas this exercise loads; 'ok' when it loads none. */
export const worst = (areas, feel = {}) => areas.reduce((w, a) => { const f = feel[a] || 'ask'; return ORDER[f] > ORDER[w] ? f : w; }, 'ok');

/**
 * Same as suggest(), but weight never goes up on a sore area unless you said it feels fine today.
 * Easier sessions done because of soreness are skipped, so they don't count as going backwards.
 */
export function suggestFor(args, areas = [], feel = 'ok') {
  const full = args.history.filter(h => !h.easy), history = full.length ? full : args.history, s = suggest({ ...args, history });
  if (!areas.length) return s;
  const where = listed(areas), back = feel === 'ok' && args.history[0]?.easy && full.length > 0;
  if (feel === 'ok' && !back) return s;
  const last = history.find(h => h.sets.some(x => x.r > 0));
  if (!last) return feel === 'ok' ? s : { ...s, reason: feel === 'bad' ? `First time, and there is pain in your ${where}. Better to swap or skip this today.` : `First time, and it works your ${where}. Start light and stop well before failure.` };
  if (s.kind === 'down' && feel !== 'bad') return s;
  const same = cut => Array.from({ length: args.item.sets }, (_, i) => { const x = last.sets[Math.min(i, last.sets.length - 1)]; return { w: clean(x.w), r: Math.max(1, x.r - cut) }; });
  if (back) return { sets: same(0), kind: 'hold', reason: `Fine again after an easier session. Match your normal one first, then build.` };
  if (feel === 'ask') return { sets: same(0), kind: 'hold', reason: `This works your ${where}. Same as last time until you say how it feels today.` };
  if (feel === 'some') return { sets: same(2), kind: 'hold', reason: `A bit off: ${where}. Same weight, stop 2 reps earlier.` };
  const light = suggest({ ...args, history: [{ ...last, hurt: true }, ...history.slice(1)] });
  return { ...light, kind: 'down', reason: `Pain in your ${where}. Go lighter, swap it or skip it. Stop if it is sharp or gets worse.` };
}
