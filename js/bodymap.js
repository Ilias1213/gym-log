// Front and back body map. Every muscle the app knows has its own shape.
import { FRONT, BACK } from './bodyshapes.js';
const BEHIND = ['traps', 'lats', 'middle back', 'lower back', 'glutes', 'hamstrings', 'abductors', 'triceps', 'calves'];
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) && k !== 'base' && k !== 'hair';
function side(shapes, level, box, { tap = false, on = '' } = {}) {
  const parts = Object.keys(shapes).filter(m => has(shapes, m)).sort((a, b) => (a === on) - (b === on)); // the chosen one on top, so its outline is whole
  return `<svg class="bm${tap ? ' tap' : ''}" viewBox="${box}" aria-hidden="true"><path class="b" d="${shapes.base}"/><path class="h" d="${shapes.hair}"/>${parts.map(m => `<path class="l${(Object.hasOwn(level, m) && level[m]) || 0}${m === on ? ' on' : ''}"${tap ? ` data-act="mus" data-m="${m}"` : ''} d="${shapes[m]}"/>`).join('')}</svg>`;
}
/** level: { muscle: 0 to 3 }. Front and back views. tap: muscles can be chosen, on: the chosen one. */
export const bodyMap = (level, how) => side(FRONT, level, '44 88 636 1260', how) + side(BACK, level, '766 88 636 1260', how);
export const levelsOf = ex => ({ ...Object.fromEntries(ex.sec.map(m => [m, 1])), ...Object.fromEntries(ex.prim.map(m => [m, 3])) });
/** Small picture for exercises without a photo: the part of the body that works, up close. */
const CLOSE = { neck: [232, 90, 260], calves: [142, 900, 440], quadriceps: [132, 610, 460], adductors: [132, 610, 460], hamstrings: [132, 610, 460], glutes: [142, 520, 440], abductors: [142, 520, 440] };
export const bodyThumb = ex => { const m = ex.prim[0]; if (!has(FRONT, m) && !has(BACK, m)) return ''; const back = BEHIND.includes(m), [x, y, s] = Object.hasOwn(CLOSE, m) ? CLOSE[m] : [122, 250, 480]; return side(back ? BACK : FRONT, levelsOf(ex), `${x + (back ? 722 : 0)} ${y} ${s} ${s}`); };
