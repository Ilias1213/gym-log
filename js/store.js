// Everything you log lives in this phone's browser storage. Nothing is uploaded.
import { DEFAULT_PREFS, MUSCLES } from './engine.js';
import { AREAS } from './body.js';
const KEY = 'nextset.v1';
export const fresh = () => ({ v: 2, prefs: structuredClone(DEFAULT_PREFS), routines: [], custom: {}, workouts: [], active: null, lastRoutineId: null, rules: null, names: {}, backup: { at: 0, snooze: 0 }, checks: {}, body: [], light: 0 });

// Imported files are untrusted: every field is rebuilt, never copied blindly.
const num = (x, a, b, d) => { const n = typeof x === 'number' ? x : NaN; return Number.isFinite(n) && n >= a && n <= b ? n : d; };
const str = (x, max, d = '') => (typeof x === 'string' ? x.slice(0, max) : d);
const arr = (x, max) => (Array.isArray(x) ? x.slice(0, max) : []);
const id = x => (typeof x === 'string' && /^[\w.\-]{1,120}$/.test(x) && !['__proto__', 'constructor', 'prototype'].includes(x) ? x : null);
const pick = (x, opts, d) => (opts.includes(x) ? x : d);
export const uid = () => crypto.randomUUID();
const obj = x => (x && typeof x === 'object' ? x : {});
export const safeUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'wger.de' ? x.href : ''; } catch { return ''; } };

function item(x) {
  x = obj(x); const exId = id(x.exId); if (!exId) return null;
  const repMin = Math.round(num(x.repMin, 1, 7200, 6));
  return { exId, sets: Math.round(num(x.sets, 1, 12, 3)), repMin, repMax: Math.max(repMin, Math.round(num(x.repMax, 1, 7200, 10))), rest: Math.round(num(x.rest, 0, 900, 120)), step: num(x.step, 0, 100, 0), ...(typeof x.warm === 'number' ? { warm: Math.round(num(x.warm, 0, 4, 0)) } : {}), unit: pick(x.unit, ['reps', 'sec'], 'reps'), ...(x.link === true ? { link: true } : {}) };
}
const set = s => { s = obj(s); return { w: num(s.w, 0, 2000, 0), r: Math.round(num(s.r, 0, 7200, 0)), ...(typeof s.rir === 'number' ? { rir: num(s.rir, 0, 10, 0) } : {}), ...(s.warm === true ? { warm: true } : {}) }; };
export function exercise(x) {
  x = obj(x); const i = id(x.id); if (!i) return null;
  const words = v => [...new Set(arr(v, 12).filter(m => MUSCLES.includes(m)))]; // only muscles the app knows
  return { id: i, name: str(x.name, 80, 'Exercise') || 'Exercise', eq: str(x.eq, 30, 'other') || 'other', mech: str(x.mech, 20), force: str(x.force, 20), cat: str(x.cat, 30, 'strength'), prim: words(x.prim), sec: words(x.sec), steps: arr(x.steps, 40).map(s => str(s, 2000)), img: 0, pics: arr(x.pics, 4).map(safeUrl).filter(Boolean), video: safeUrl(x.video), credit: str(x.credit, 120), ...(x.hidden === true ? { hidden: true } : {}) };
}
function prefs(p) {
  p = obj(p); const d = structuredClone(DEFAULT_PREFS), s = obj(p.steps);
  for (const k in d.steps) d.steps[k] = num(s[k], 0.25, 50, d.steps[k]);
  return { ...d, done: p.done === true, goal: pick(p.goal, ['size', 'strength', 'both'], d.goal), style: pick(p.style, ['double', 'linear', 'effort', 'topset'], d.style), effort: pick(p.effort, ['failure', 'last', 'near', 'easy'], d.effort), pace: pick(p.pace, ['careful', 'steady', 'fast'], d.pace), stall: pick(p.stall, ['reset', 'hold'], d.stall), priority: MUSCLES.filter(m => arr(p.priority, 20).includes(m)), sore: AREAS.filter(a => arr(p.sore, 20).includes(a)), bar: num(p.bar, 0, 50, 20), sound: p.sound !== false, vibrate: p.vibrate !== false, notify: p.notify === true, awake: p.awake !== false, dark: p.dark !== false };
}
export function sanitize(x) {
  x = obj(x); const s = fresh(); s.prefs = prefs(x.prefs);
  for (const c of arr(Object.values(obj(x.custom)), 2000)) { const e = exercise(c); if (e) s.custom[e.id] = e; }
  s.routines = arr(x.routines, 100).map(r => { r = obj(r); return { id: id(r.id) || uid(), name: str(r.name, 60, 'Routine') || 'Routine', items: arr(r.items, 60).map(item).filter(Boolean).map(i => { if (x.v !== 2 && !i.warm) delete i.warm; return i; }) }; // before v2 a 0 only meant "not set"
    });
  s.workouts = arr(x.workouts, 20000).map(w => {
    w = obj(w); const start = num(w.start, 1, 4e12, 0); if (!start) return null;
    const entries = arr(w.entries, 80).map(e => { const it = item(e); if (!it) return null; const sets = arr(e.sets, 40).map(set).filter(q => q.r > 0); return sets.some(q => !q.warm) ? { exId: it.exId, repMin: it.repMin, repMax: it.repMax, unit: it.unit, hurt: e.hurt === true, ...(e.link === true ? { link: true } : {}), ...(e.easy === true ? { easy: true } : {}), ...(e.light === true ? { light: true } : {}), note: str(e.note, 500), sets } : null; }).filter(Boolean);
    return entries.length ? { id: id(w.id) || uid(), routineId: id(w.routineId), name: str(w.name, 60, 'Workout'), start, end: Math.max(start, num(w.end, 1, 4e12, start)), entries } : null;
  }).filter(Boolean).sort((a, b) => a.start - b.start);
  s.lastRoutineId = id(x.lastRoutineId);
  for (const [k, v] of Object.entries(obj(x.names)).slice(0, 2000)) if (id(k) && str(v, 60).trim()) s.names[k] = str(v, 60).trim();
  for (const [k, v] of Object.entries(obj(x.checks)).slice(-200)) if (/^(add|cut|swap|ease):[\w.\- ]{1,120}$/.test(k)) s.checks[k] = num(v, 0, 4e12, 0);
  s.body = arr(x.body, 5000).map(b => { b = obj(b); return { t: num(b.t, 1, 4e12, 0), kg: num(b.kg, 25, 300, 0) }; }).filter(b => b.t && b.kg).sort((a, b) => a.t - b.t);
  s.light = num(x.light, 1, Date.now() + 8 * 864e5, 0); // an easy week never lasts longer than it should
  s.backup = { at: num(obj(x.backup).at, 0, 4e12, 0), snooze: num(obj(x.backup).snooze, 0, 1e5, 0) };
  return s;
}

export let state = fresh();
export let problem = '', kept = '';
export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { problem = 'This browser is blocking storage, so nothing will be saved.'; kept = problem; }
  if (!raw) return;
  try {
    const x = JSON.parse(raw); state = sanitize(x);
    if (x.active && Array.isArray(x.active.entries)) state.active = x.active; // written by this app only, never by import
    state.rules = x.rules || null;
  } catch { try { localStorage.setItem(KEY + '.broken', raw); } catch {} problem = 'Saved data could not be read. A copy was kept; import your last backup from the Coach tab.'; kept = problem; }
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); problem = kept; return true; }
  catch { problem = 'Your phone storage is full or blocked. The last change was not saved. Export a backup from the Coach tab.'; return false; }
}
export const exportText = () => JSON.stringify({ app: 'next-set', ...state, active: null }, null, 1);
export function importText(text) {
  if (text.length > 2e7) throw new Error('That file is too big to be a Next Set backup.');
  let x; try { x = JSON.parse(text); } catch { throw new Error('That file is not a Next Set backup.'); }
  if (!x || x.app !== 'next-set') throw new Error('That file is not a Next Set backup.');
  const rules = state.rules; state = sanitize(x); state.rules = rules; state.backup = { at: Date.now(), snooze: 0 }; kept = ''; save();
}
// Workouts that exist only on this phone so far.
export const unsaved = () => state.workouts.filter(w => w.end > state.backup.at).length;
// Warm-ups are kept in the log but never used for suggestions, bests or charts.
export const historyOf = exId => { const out = []; for (let i = state.workouts.length - 1; i >= 0; i--) for (const e of state.workouts[i].entries) if (e.exId === exId) { const sets = e.sets.filter(s => !s.warm); if (sets.length) out.push({ ...e, sets, date: state.workouts[i].start }); } return out; };
