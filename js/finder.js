// Puts the exercises that matter to you first, and forgives typing mistakes.
const DAY = 864e5;
export const GROUPS = {
  Chest: ['chest'], Back: ['lats', 'middle back', 'traps', 'lower back', 'neck'], Shoulders: ['shoulders'], Biceps: ['biceps'], Triceps: ['triceps'],
  Legs: ['quadriceps', 'hamstrings', 'calves', 'adductors', 'abductors'], Glutes: ['glutes', 'abductors'], Abs: ['abdominals'], Forearms: ['forearms'],
};
export const groupOf = m => Object.keys(GROUPS).find(g => GROUPS[g].includes(m)) || '';
/**
 * How relevant an exercise is to you. What you do comes first, more so if you do it often and recently.
 * After that: your usual equipment, the muscles you want to bring up, and nothing that loads a sore area.
 */
export function relevance({ workouts, routines, priority = [], find, sore = () => [], now = Date.now() }) {
  const use = new Map(), gear = new Map(), planned = new Set(routines.flatMap(r => r.items.map(i => i.exId))); let total = 0;
  for (const w of workouts) { const k = 0.5 ** (Math.max(0, now - w.start) / DAY / 45); for (const e of w.entries) { use.set(e.exId, (use.get(e.exId) || 0) + k); const eq = find(e.exId)?.eq; if (eq) { gear.set(eq, (gear.get(eq) || 0) + k); total += k; } } }
  const yours = x => use.has(x.id) || planned.has(x.id);
  const score = x => (yours(x) ? 6 + Math.min(3, Math.log2(1 + (use.get(x.id) || 0))) + (planned.has(x.id) ? 0.5 : 0)
    : 1.2 * (total ? (gear.get(x.eq) || 0) / total : 0) + (x.prim.some(m => priority.includes(m)) ? 0.8 : 0) - (sore(x.id).length ? 2 : 0));
  return { score, yours };
}
/** Number of typing mistakes between two words: a wrong, missing, extra or swapped letter counts as one. */
export function typos(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); }
    if (Math.min(...c) > max) return max + 1; p2 = p; p = c;
  }
  return p[b.length];
}
/** Swap words the list does not know for the closest one it does. vocab: Map of word to how often it occurs. */
export function correct(words, vocab) {
  const all = [...vocab];
  return words.map(w => {
    if (w.length < 4 || all.some(([v]) => v.startsWith(w))) return w;
    const max = w.length < 6 ? 1 : 2; let best = null;
    for (const [v, n] of all) { const d = Math.min(typos(w, v, max), v.length > w.length ? typos(w, v.slice(0, w.length), max) + 0.5 : 9); if (d <= max && (!best || d < best.d || (d === best.d && n > best.n))) best = { v, d, n }; }
    return best ? best.v : w;
  });
}
