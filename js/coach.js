// Builds the text you can share with a coach. Nothing is sent until you choose where it goes.
import { e1rm, weeklySets, weeklyDays, fmt } from './engine.js';
const DAY = 864e5, date = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function summary({ state, answers, question, name, find, plan, now = Date.now() }) {
  const real = e => e.sets.filter(s => !s.warm), one = (s, u) => (u === 'sec' ? `${s.w ? fmt(s.w) + 'kg ' : ''}${s.r}s` : `${s.w ? fmt(s.w) + 'kg' : 'bodyweight'} x ${s.r}${s.rir !== undefined ? ` (${s.rir} left)` : ''}`);
  const p = state.prefs, recent = state.workouts.filter(w => now - w.start < 28 * DAY).slice(-12), a = state.active, L = [];
  L.push(`Next Set training summary, ${date(now)}`, '', `My question: ${question || 'Look at my training and tell me what to change, if anything.'}`, '', 'MY ANSWERS IN THE APP', ...answers.map(([q, v]) => `- ${q} ${v}`));
  L.push(`- Smallest jumps in kg: ${Object.entries(p.steps).map(([k, v]) => `${k} ${fmt(v)}`).join(', ')}. Bar ${fmt(p.bar)} kg.`);
  const kg = state.body || [], old = kg.findLast(x => kg.at(-1).t - x.t >= 27 * DAY) || kg[0];
  if (kg.length) L.push(`- Body weight: ${fmt(kg.at(-1).kg)} kg on ${date(kg.at(-1).t)}${old !== kg.at(-1) ? `, ${fmt(old.kg)} kg on ${date(old.t)}` : ''}. Pull-ups, chin-ups and dips are logged without it.`);
  if (state.light > now) L.push(`- I am in an easy week until ${date(state.light - 1)}: weights and sets are lower on purpose.`);
  if (a?.feel && Object.keys(a.feel).length) L.push(`- Body check today: ${Object.entries(a.feel).map(([k, v]) => `${k} ${{ ok: 'fine', some: 'a bit off', bad: 'hurt' }[v]}`).join(', ')}`);
  L.push('', 'MY ROUTINES (in rotation order)');
  if (!state.routines.length) L.push('None yet.');
  for (const r of state.routines) { L.push(`${r.name}:`); for (const it of r.items) { const s = plan(it).sets[0]; L.push(`- ${name(it.exId)}: ${it.sets} sets of ${it.repMin} to ${it.repMax} ${it.unit === 'sec' ? 'seconds' : 'reps'}, rest ${it.rest}s${s && s.r ? `, app suggests ${one(s, it.unit)} next` : ''}${it.link ? ' (superset with the next one)' : ''}`); } }
  if (a) { L.push('', `WORKOUT IN PROGRESS: ${a.name}`); for (const e of a.entries) L.push(`- ${name(e.exId)}: ${e.sets.filter(s => s.done && !s.warm).map(s => one(s, e.unit)).join(', ') || 'not started'}`); }
  L.push('', `WORKOUTS, LAST 4 WEEKS (${recent.length} shown, warm-ups left out)`);
  if (!recent.length) L.push('None yet.');
  for (const w of recent) { L.push(`${date(w.start)}, ${w.name}, ${Math.max(1, Math.round((w.end - w.start) / 6e4))} min:`); for (const e of w.entries) L.push(`- ${name(e.exId)}: ${real(e).map(s => one(s, e.unit)).join(', ')}${e.hurt ? ' [it hurt]' : ''}${e.easy ? ' [kept easy, sore area]' : ''}${e.light ? ' [easy week]' : ''}${e.link ? ' [superset with the next one]' : ''}${e.note ? ` [note: ${e.note.replace(/\s+/g, ' ').slice(0, 160)}]` : ''}`); }
  const first = {}, latest = {};
  for (const w of state.workouts) if (now - w.start < 84 * DAY) for (const e of w.entries) { if (e.unit === 'sec' || e.easy || e.light) continue; const m = Math.max(0, ...real(e).filter(s => s.w > 0).map(s => e1rm(s.w, s.r, s.rir || 0))); if (m) { first[e.exId] ??= m; latest[e.exId] = m; } }
  const moved = Object.keys(latest).filter(k => Math.round(first[k]) !== Math.round(latest[k]));
  if (moved.length) L.push('', 'ESTIMATED ONE-REP MAX, LAST 12 WEEKS', ...moved.map(k => `- ${name(k)}: ${Math.round(first[k])} to ${Math.round(latest[k])} kg`));
  const days = weeklyDays(state.workouts, find, now), m = Object.entries(weeklySets(state.workouts, find, now)).sort((x, y) => y[1] - x[1]);
  if (m.length) L.push('', 'SETS PER MUSCLE, LAST 7 DAYS (helper muscles count half; days = days with 2 sets or more)', m.map(([k, v]) => `${k} ${fmt(v)} (${days[k] || 0} days)`).join(', '));
  const text = L.join('\n'); return text.length > 14000 ? text.slice(0, 13950) + '\n[older details left out]' : text;
}
