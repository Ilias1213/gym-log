// Areas that bother you: which exercises load them, and what that does to today's suggestion.
import { suggest, clean } from './engine.js';
export const AREAS = ['knees', 'shoulders', 'lower back', 'elbows', 'wrists', 'hips', 'neck'];
const has = (ex, ...m) => ex.prim.some(x => m.includes(x)), helps = (ex, ...m) => ex.sec.some(x => m.includes(x));
const LOADS = {
  knees: (x, n) => has(x, 'quadriceps') || helps(x, 'quadriceps') || /squat|lunge|leg press|step.?up|jump|leg extension/.test(n),
  shoulders: (x, n) => has(x, 'shoulders', 'chest') || helps(x, 'shoulders') || /bench press|overhead|\bdips?\b|upright|pullover|skull/.test(n),
  'lower back': (x, n) => has(x, 'lower back') || helps(x, 'lower back') || /deadlift|good morning|bent.over|barbell.*squat|t-bar/.test(n),
  elbows: x => has(x, 'triceps', 'biceps', 'forearms') || helps(x, 'triceps'),
  wrists: (x, n) => has(x, 'forearms') || /push-?up|wrist|\bclean\b|snatch|front squat|barbell curl/.test(n),
  hips: (x, n) => has(x, 'glutes', 'adductors', 'abductors') || /squat|lunge|deadlift|hip|leg press/.test(n),
  neck: (x, n) => has(x, 'neck', 'traps') || /shrug|upright|behind.*neck/.test(n),
};
export const areasOf = (ex, sore) => (ex.cat === 'stretching' ? [] : sore.filter(a => LOADS[a]?.(ex, ex.name.toLowerCase())));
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
  const where = areas.join(' and '), back = feel === 'ok' && args.history[0]?.easy && full.length > 0;
  if (feel === 'ok' && !back) return s;
  const last = history.find(h => h.sets.some(x => x.r > 0));
  if (!last) return feel === 'ok' ? s : { ...s, reason: feel === 'bad' ? `First time, and your ${where} hurt. Better to swap or skip this today.` : `First time, and it works your ${where}. Start light and stop well before failure.` };
  if (s.kind === 'down' && feel !== 'bad') return s;
  const same = cut => Array.from({ length: args.item.sets }, (_, i) => { const x = last.sets[Math.min(i, last.sets.length - 1)]; return { w: clean(x.w), r: Math.max(1, x.r - cut) }; });
  if (back) return { sets: same(0), kind: 'hold', reason: `Good that your ${where} feel fine. Match your normal session first, then build again.` };
  if (feel === 'ask') return { sets: same(0), kind: 'hold', reason: `This works your ${where}. Same as last time until you say how they feel today.` };
  if (feel === 'some') return { sets: same(2), kind: 'hold', reason: `Your ${where} feel a bit off. Same weight, stop 2 reps earlier.` };
  const light = suggest({ ...args, history: [{ ...last, hurt: true }, ...history.slice(1)] });
  return { ...light, kind: 'down', reason: `Your ${where} hurt. Go lighter, swap it or skip it. Stop if the pain is sharp or gets worse.` };
}
