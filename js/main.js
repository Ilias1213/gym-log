import { state, load, save, problem, uid, exportText, importText, historyOf, unsaved } from './store.js';
import { liveTargets, planWarm, defaultsFor, stepFor, plates, weeklySets, weeklyDays, hits, countSets, e1rm, fmt, isAssisted, isBodyweight, usesBody, lifted, power, bodyAt, sinceEasy, easySets, TARGET_RIR } from './engine.js';
import * as cat from './catalog.js';
import * as sci from './science.js';
import * as timer from './timer.js';
import { AREAS, BODY, listed, areasOf, worst, suggestFor } from './body.js';
import { summary as coachText } from './coach.js';
import { review, applyReview } from './review.js';
import { bodyMap, bodyThumb, levelsOf } from './bodymap.js';
import * as ss from './superset.js';
import { GROUPS, groupOf, relevance } from './finder.js';
import { readExport, match, rangeFrom } from './import.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), restBar = $('#rest'), nav = $('#nav'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
const clock = s => (s < 0 ? '-' : '') + `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
const day = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
const ago = t => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : day(t); };
const number = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) && x >= 0 ? x : null; };
const I = { search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z', link: 'M9.5 14.5l5-5M11 7l2-2a4 4 0 0 1 6 6l-2 2M13 17l-2 2a4 4 0 0 1-6-6l2-2', back: 'M15 5l-7 7 7 7', more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M5 12.5l4.5 4.5L19 7', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', train: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', list: 'M4 6h16M4 12h16M4 18h10', chart: 'M5 19V11M12 19V5M19 19v-6', coach: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5', play: 'M8 5.5v13l10.5-6.5z' };
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
const ib = (act, ic, label, data = '', cls = '') => `<button class="ib ${cls}" data-act="${act}" aria-label="${esc(label)}" ${data}>${icon(ic)}</button>`;
const top = (title, back, right = '') => `<header class="top">${back ? `<a class="ib" href="${back}" aria-label="Back">${icon('back')}</a>` : ''}<h1>${esc(title)}</h1>${right}</header>`;
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); };
function ask(title, text, options) {
  return new Promise(done => {
    dlg.innerHTML = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="stack">${options.map((o, i) => `<button class="btn ${o.cls || ''}" value="${i}">${esc(o.label)}</button>`).join('')}</div>`;
    dlg.onclick = e => { const b = e.target.closest('button'); if (b) dlg.close(b.value); else if (e.target === dlg) dlg.close(''); };
    dlg.onclose = () => done(dlg.returnValue === '' ? null : options[+dlg.returnValue]?.value ?? null);
    dlg.returnValue = ''; dlg.showModal();
  });
}

// ---------- shared lookups ----------
const online = new Map();
const look = id => cat.find(id) || online.get(id) || null;
const keep = id => { if (Object.hasOwn(state.custom, id)) delete state.custom[id].hidden; const x = online.get(id); if (x && !cat.find(id)) { state.custom[id] = x; save(); } };
const nameOf = id => (Object.hasOwn(state.names, id) ? state.names[id] : look(id)?.name) || 'Removed exercise';
const real = sets => sets.filter(s => !s.warm);
const setName = (e, k) => (e.sets[k].warm ? (e.sets[k].opt ? 'optional warm-up' : 'warm-up') : `${linked(e) ? 'round' : 'set'} ${real(e.sets.slice(0, k + 1)).length}`);
const linked = e => { const l = state.active?.entries || [], i = l.indexOf(e); return i >= 0 && ss.isLinked(l, i); };
const GONE = { name: '', eq: 'other', prim: [], sec: [], cat: 'strength', force: '', mech: '' };
const soreList = () => { const x = state.active?.extra || []; return AREAS.filter(a => state.prefs.sore.includes(a) || x.includes(a)); };
const soreIn = exId => areasOf(look(exId) || GONE, soreList());
const feeling = exId => worst(soreIn(exId), state.active?.feel);
// Body weight counts in pull-ups, chin-ups and dips. If you weigh less than back then, today's weight is used, so losing weight never looks like getting weaker.
const bodyNow = () => state.body.at(-1)?.kg ?? null;
const withBody = ex => usesBody(ex) || isAssisted(ex);
const hist = id => { const ex = look(id) || GONE, b = state.body.length > 0 && withBody(ex); return historyOf(id).map(h => { const kg = b ? Math.min(bodyAt(state.body, h.date), bodyNow()) : null; return { ...h, ...(kg ? { kg } : {}), ...(h.unit === 'sec' ? {} : { score: Math.max(...h.sets.map(s => power(ex, s, kg, s.rir || 0))) }) }; }); };
const volume = (exId, sets, unit) => { if (unit === 'sec') return 0; const ex = look(exId) || GONE, b = bodyNow() && withBody(ex); return sets.reduce((a, s) => a + (b ? lifted(ex, s.w || 0, bodyNow()) : s.w || 0) * (s.r || 0), 0); };
const lightNow = () => (state.active ? !!state.active.light : state.light > Date.now());
const suggestion = item => { const ex = look(item.exId) || GONE, h = hist(item.exId), x = { item, ex, history: sinceEasy(h), prefs: state.prefs, rules: sci.rules() }; return (lightNow() && feeling(item.exId) !== 'bad' && easySets({ ...x, history: h })) || soreSuggestion(x); };
const soreSuggestion = x => suggestFor(x, soreIn(x.item.exId).filter(a => feeling(x.item.exId) === (state.active?.feel?.[a] || 'ask') || !state.active), feeling(x.item.exId));
const aimRir = () => (state.active?.light ? 3 : TARGET_RIR[state.prefs.effort]);
const range = it => (it.unit === 'sec' ? `${it.repMin} to ${it.repMax} s` : it.repMin === it.repMax ? `${it.repMin} reps` : `${it.repMin} to ${it.repMax} reps`);
const setText = (s, unit) => (unit === 'sec' ? `${s.w ? fmt(s.w) + ' kg, ' : ''}${s.r} s` : s.w ? `${fmt(s.w)} × ${s.r}` : n(s.r, 'rep'));
const picture = (ex, i = 0) => (ex?.art && ex.artn > i ? `img/art/${encodeURIComponent(ex.art)}-${i}.webp` : ''); // one drawing style everywhere, else the body map
const thumb = ex => { const p = picture(ex, (ex?.artn || 1) - 1); return `<span class="thumb ${p ? '' : 'drawn'}">${p ? `<img src="${esc(p)}" alt="" loading="lazy" width="56" height="56">` : bodyThumb(ex || GONE) || icon('train')}</span>`; };

// ---------- questionnaire ----------
const strip = a => `<span class="strip">${a.map(x => `<b>${x}</b>`).join('')}</span>`;
const QUIZ = [
  { key: 'goal', q: 'What are you training for?', opts: [['size', 'Muscle size', 'Mostly 6 to 15 reps'], ['strength', 'Strength', 'Heavier, 3 to 6 reps on big lifts'], ['both', 'Both', '5 to 8 reps on big lifts, more on the rest']] },
  { key: 'style', q: 'How do you like to progress?', note: 'Each example shows the same lift over a few sessions.', opts: [
    ['double', 'Reps first, then weight', 'Fill the rep range, then go up.', ['60 × 8', '60 × 9', '60 × 10', '62.5 × 8']],
    ['linear', 'Weight every session', 'Hit your reps once and the weight goes up.', ['60 × 6', '62.5 × 6', '65 × 6', '67.5 × 6']],
    ['effort', 'By how hard it felt', 'You also note how many reps you had left.', ['60, 4 left', '62.5, 2 left', '62.5, 2 left', '65, 1 left']],
    ['topset', 'One heavy set, then lighter', 'Push set 1, then lighter sets for more reps.', ['80 × 6', '70 × 8', '70 × 8']]] },
  { key: 'effort', q: 'How hard do you push your sets?', opts: [['failure', 'To failure', 'Until you cannot do another clean rep'], ['last', 'Only the last set to failure', 'Stop 1 rep short on the others'], ['near', '1 or 2 reps left', 'Hard, but never missing a rep'], ['easy', '3 reps left', 'Easier to recover from']] },
  { key: 'pace', q: 'How fast should the app push you?', opts: [['careful', 'Careful', 'Hit the target twice before the weight goes up'], ['steady', 'Steady', 'Hit the target once and go up'], ['fast', 'Fast', 'Double jumps when you beat the target easily']] },
  { key: 'stall', q: 'What if you get stuck for 3 sessions?', opts: [['reset', 'Drop about 10% and climb again'], ['hold', 'Stay at the same weight and keep trying']] },
  { key: 'priority', q: 'Any muscles you want to bring up?', note: 'Optional. They get an extra set by default and come first in Progress.', multi: () => cat.MUSCLES },
  { key: 'sore', q: 'Does any part of your body bother you?', note: 'Optional. The app asks how it feels before each workout, and never adds weight there unless you say it is fine.', multi: () => AREAS, groups: BODY },
];
const chipSets = (sets, act, on) => Object.entries(sets).map(([t, list]) => `${t ? `<h2 class="gh">${t}</h2>` : ''}<div class="chips wrap">${list.map(m => `<button class="chip" data-act="${act}" data-v="${m}" aria-pressed="${on.includes(m)}">${cap(m)}</button>`).join('')}</div>`).join('');
let quizAt = 0, quizOne = false;
const answer = k => { const q = QUIZ.find(x => x.key === k); return q.multi ? state.prefs[k].map(cap).join(', ') || 'None' : q.opts.find(o => o[0] === state.prefs[k])?.[1]; };
function viewQuiz() {
  const q = QUIZ[quizAt], v = state.prefs[q.key];
  const opts = q.multi ? chipSets(q.groups || { '': q.multi() }, 'qmulti', v)
    : `<div class="stack">${q.opts.map(([k, l, d, ex]) => `<button class="opt" data-act="qpick" data-v="${k}" aria-pressed="${state.prefs.done || quizOne ? v === k : false}"><strong>${l}</strong>${d ? `<span>${d}</span>` : ''}${ex ? strip(ex) : ''}</button>`).join('')}</div>`;
  return `<header class="top">${quizAt && !quizOne ? ib('qback', 'back', 'Previous question') : quizOne || state.prefs.done ? `<a class="ib" href="#/coach" aria-label="Back">${icon('back')}</a>` : ''}<p class="grow muted">${quizOne ? 'Change your answer' : `Question ${quizAt + 1} of ${QUIZ.length}`}</p></header>
    ${quizOne ? '' : `<div class="qbar" aria-hidden="true">${QUIZ.map((_, i) => `<i class="${i <= quizAt ? 'on' : ''}"></i>`).join('')}</div>`}<h1 class="ask">${q.q}</h1>${q.note ? `<p class="muted lead">${q.note}</p>` : ''}${opts}${q.multi ? btn('qnext', quizOne ? 'Save' : quizAt < QUIZ.length - 1 ? 'Next' : 'Finish', 'main wide') : ''}`;
}

// ---------- backup ----------
function remind() { const k = unsaved(); return k < 5 || k < state.backup.snooze ? '' : `<section class="note"><p>${state.backup.at ? `${n(k, 'workout')} since your last backup.` : `${n(k, 'workout')} logged and no backup yet.`} They exist only on this device.</p><div class="two-b">${btn('backup', 'Back up now', 'main small')}${btn('later', 'Later', 'plain small')}</div></section>`; }
async function backup() { // the share sheet can put it in Drive or mail, so it survives a lost phone
  const name = `next-set-backup-${new Date().toISOString().slice(0, 10)}`, text = exportText(), done = m => { state.backup = { at: Date.now(), snooze: 0 }; save(); render(); toast(m); };
  const file = new File([text], name + '.txt', { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return done('Backup shared.'); } catch (err) { if (err.name === 'AbortError') return toast('Backup cancelled.'); } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); done('Backup saved to your downloads.');
}

// ---------- body maps ----------
const heat = (m, full) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v >= full ? 3 : v >= full / 2 ? 2 : v > 0 ? 1 : 0]));
const planned = items => countSets(items.map(i => ({ exId: i.exId, n: i.sets })), look);
const topMuscles = (m, k = 20) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, k);
const miniMap = items => `<span class="mm" aria-hidden="true">${bodyMap(heat(planned(items), 6))}</span>`;
const mapKey = (a, b, c) => `<p class="key"><i class="l1"></i>${a}<i class="l2"></i>${b}<i class="l3"></i>${c}</p>`;
const MAIN_M = ['chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps', 'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves'];
let mus = ''; // the muscle chosen on a map
// What trained the chosen muscle. list: [{ exId, n: sets }]
function muscleCard(list, head, find) {
  if (!mus) return '<p class="tip">Tap a muscle for details.</p>';
  const by = new Map(); for (const x of list) by.set(x.exId, (by.get(x.exId) || 0) + x.n);
  const rows = [...by].map(([id, k]) => { const c = countSets([{ exId: id, n: k }], look); return [id, Object.hasOwn(c, mus) ? c[mus] : 0]; }).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
  return `<section class="mc" aria-live="polite"><div class="mh"><div><h3>${cap(mus)}</h3><p>${head}</p></div>${ib('mus', 'x', 'Close', `data-m="${mus}"`)}</div>${rows.length ? `<ul>${rows.map(([id, k]) => `<li><a href="#/exercise/${encodeURIComponent(id)}">${esc(nameOf(id))}</a>${look(id).prim.includes(mus) ? '' : '<span>helps</span>'}<b>${n(k, 'set')}</b></li>`).join('')}</ul>` : ''}${find}</section>`;
}
const pickable = m => cat.MUSCLES.includes(m);
function routineMap(items, id) {
  const m = planned(items); if (!Object.keys(m).length) return '';
  return `<section class="rmap" id="rmap"><h2 class="sec">What this routine works</h2><div class="maps">${bodyMap(heat(m, 6), { tap: true, on: mus })}</div>${mapKey('1 to 2 sets', '3 to 5', '6 or more')}${muscleCard(items.map(i => ({ exId: i.exId, n: i.sets })), m[mus] ? `${n(m[mus], 'set')} in this routine` : 'Not in this routine', mus && !picker ? btn('madd', `Add exercises for ${mus}`, 'small', `data-id="${id}"`) : '')}<p class="sum">${topMuscles(m).map(([k, v]) => `<span>${esc(cap(k))} <b>${fmt(v)}</b></span>`).join('')}</p></section>`;
}

// ---------- routine check ----------
function swapOptions(id) { // same muscle, same kind of movement, not already used, easy on sore areas
  const ex = look(id); if (!ex) return []; const used = new Set(state.routines.flatMap(r => r.items.map(i => i.exId))), gear = new Set(), out = [];
  const fits = ex.prim.length ? cat.search({ muscle: ex.prim[0] }).filter(x => x.id !== id && !used.has(x.id) && x.cat === 'strength' && x.force !== 'static' && (!ex.mech || x.mech === ex.mech) && (/deadlift/i.test(ex.name) || !/deadlift/i.test(x.name)) && !soreIn(x.id).length && !historyOf(x.id).slice(0, 3).some(h => h.hurt)) : [];
  for (const x of fits) if (!gear.has(x.eq)) { gear.add(x.eq); out.push(x); } // different equipment first
  return [...out, ...fits.filter(x => !out.includes(x))].slice(0, 3);
}
const picks = {};
const checks = () => review({ state, target: sci.rules().weeklySets, find: look, history: hist, sore: soreIn, options: swapOptions });
function viewCheck() {
  const list = state.active ? [] : checks(); if (!list.length) return '';
  const sets = x => fmt(Math.round(x));
  return `<section class="check"><h2>Routine check</h2>${list.map(s => {
    if (s.type === 'ease') return `<div class="ci"><h3>Take an easy week?</h3><p>${s.facts.stuck === s.facts.of ? `All ${s.facts.of}` : `${s.facts.stuck} of the ${s.facts.of}`} exercises you do most stopped improving in the last 4 weeks, so you may be tired. For 7 days: about 10% less weight and one set fewer per exercise.</p><p>It can help you recover, but it does not build extra muscle. Skip it if you feel fresh.</p><div class="two-b">${btn('ckapply', 'Start easy week', 'main small', 'data-k="ease:week"')}${btn('cklater', 'Not now', 'plain small', 'data-k="ease:week"')}</div></div>`;
    const nm = esc(nameOf(s.exId)), f = s.facts, r = s.routineId && esc(routine(s.routineId).name), m = s.muscle;
    const title = s.type === 'add' ? `Add a set to ${nm}` : s.type === 'cut' ? `Remove a set from ${nm}` : `Swap ${nm}`;
    const why = s.type === 'add' ? `${cap(m)}: about ${sets(f.week)} sets a week, under the ${sets(f.goal)} to aim for. Your lifts there are not dropping. In ${r}, go from ${f.sets} to ${f.sets + 1} sets.`
      : s.type === 'cut' ? `${cap(m)}: about ${sets(f.week)} sets a week, and your lifts are going down. Less may help you recover. In ${r}, go from ${f.sets} to ${n(f.sets - 1, "set")}.`
      : f.stuck ? `No new best in ${f.stuck} sessions${state.prefs.stall === 'reset' ? ', even after going lighter' : ''}. A similar exercise can get you moving again.` : `It hurt or had to be kept easy in ${f.hurts} of your last ${f.of} sessions. These avoid the areas you marked.`;
    const on = s.options && (s.options.some(o => o.id === picks[s.key]) ? picks[s.key] : s.options[0].id);
    return `<div class="ci"><h3>${title}</h3><p>${why}</p>${s.options ? `<div class="opts" role="group" aria-label="Replace with">${s.options.map(o => `<button data-act="ckpick" data-k="${esc(s.key)}" data-id="${esc(o.id)}" aria-pressed="${o.id === on}">${thumb(o)}<span>${esc(nameOf(o.id))}</span></button>`).join('')}</div>` : ''}<div class="two-b">${btn('ckapply', s.options ? 'Swap to this' : 'Apply', 'main small', `data-k="${esc(s.key)}" data-id="${esc(on || '')}"`)}${btn('cklater', 'Not now', 'plain small', `data-k="${esc(s.key)}"`)}</div></div>`;
  }).join('')}</section>`;
}

// ---------- train ----------
function nextRoutine() { const r = state.routines; if (!r.length) return null; const i = r.findIndex(x => x.id === state.lastRoutineId); return r[(i + 1) % r.length]; }
const lastDone = id => { for (let i = state.workouts.length - 1; i >= 0; i--) if (state.workouts[i].routineId === id) return state.workouts[i].start; return null; };
function viewTrain() {
  const a = state.active, next = nextRoutine();
  let h = top('Train') + (a ? '' : remind());
  if (sci.pending()) h += `<a class="note" href="#/coach">New training rules are ready for you to check.</a>`;
  if (!a && state.light > Date.now()) h += `<section class="note ease"><p>Easy week until ${day(state.light - 1)}</p>${btn('endlight', 'End it now', 'plain small')}</section>`;
  if (a) h += `<section class="hero"><p>In progress</p><h2>${esc(a.name)}</h2><a class="btn main wide" href="#/workout">Resume workout</a></section>`;
  else if (next?.items.length) h += `<section class="hero"><div class="ht"><div><p>Next up</p><h2>${esc(next.name)}</h2></div>${miniMap(next.items)}</div><ol class="plan">${next.items.map(it => { const s = suggestion(it), x = s.sets[0]; return `<li class="${it.link ? 'lk' : ''}"><span>${esc(nameOf(it.exId))}</span><b class="${s.kind}">${x.r === null ? 'new' : setText(x, it.unit)}</b></li>`; }).join('')}</ol>${btn('start', 'Start workout', 'main wide', `data-id="${next.id}"`)}</section>`;
  else if (!state.routines.length) h += `<section class="empty"><div class="maps">${bodyMap({ chest: 3, shoulders: 2, quadriceps: 3, lats: 3, hamstrings: 2, glutes: 1, triceps: 1, abdominals: 1 })}</div><h2>Build your first routine</h2><p>Pick exercises from the list and set your sets and reps. From the second session on, you get a suggested weight and reps for every set.</p></section>`;
  h += viewCheck();
  if (state.routines.length) h += `<h2 class="sec">Your routines</h2><ul class="rows">${state.routines.map(r => { const d = lastDone(r.id); return `<li><a class="rt-a" href="#/routine/${r.id}">${r.items.length ? miniMap(r.items) : ''}<span class="two"><strong>${esc(r.name)}</strong><span class="clip">${r.items.map(i => esc(nameOf(i.exId))).join(', ') || 'No exercises yet'}</span>${d ? `<span>Last done ${ago(d)}</span>` : ''}</span></a>${a || !r.items.length ? '' : btn('start', 'Start', 'soft small', `data-id="${r.id}"`)}</li>`; }).join('')}</ul>`;
  return h + `<div class="stack gap">${btn('newroutine', 'New routine', state.routines.length ? 'wide' : 'main wide')}${a ? '' : btn('freestyle', 'Start an empty workout', 'plain wide')}</div>`;
}

// ---------- routine editor ----------
const routine = id => state.routines.find(r => r.id === id);
const field = (label, i, k, v, w = '', ph = '') => `<label class="f ${w}"><span>${label}</span><input inputmode="decimal" data-item="${i}" data-k="${k}" value="${v}" placeholder="${ph}" autocomplete="off"></label>`;
function viewRoutine(id) {
  const r = routine(id); if (!r) return missing();
  return top('Edit routine', '#/', ib('rmenu', 'more', 'Routine options', `data-id="${id}"`)) +
    `<label class="f name"><span>Name</span><input data-rname="${id}" value="${esc(r.name)}" maxlength="60" autocomplete="off"></label>
    ${r.items.length ? '' : '<p class="muted lead">No exercises yet. Add some and put them in the order you do them.</p>'}
    <ol class="edit">${r.items.map((it, i) => { const ex = look(it.exId) || GONE, s = it.unit === 'sec', g = ss.range(r.items, i), tied = g.b > g.a, L = tied ? LETTERS[i - g.a] : ''; return `<li class="${tied ? 'tie l' + L : ''} ${i > g.a ? 'more-tie' : ''}"><div class="eh"><a href="#/exercise/${encodeURIComponent(it.exId)}">${thumb(ex)}<span>${tied ? `<b class="lt">${L}</b> ` : ''}${esc(nameOf(it.exId))}</span></a>${ib('imove', 'up', 'Move up', `data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}`)}${ib('imove', 'down', 'Move down', `data-i="${i}" data-d="1" ${i < r.items.length - 1 ? '' : 'disabled'}`)}${ib('idel', 'x', 'Remove', `data-i="${i}"`)}</div>
      <div class="fs">${field('Sets', i, 'sets', it.sets)}${field(s ? 'Seconds from' : 'Reps from', i, 'repMin', it.repMin)}${field('to', i, 'repMax', it.repMax)}${it.link && i < g.b ? '' : field(tied ? 'Rest after' : 'Rest (s)', i, 'rest', it.rest)}</div>
      <details><summary>More</summary><div class="fs">${field('Smallest jump (kg)', i, 'step', fmt(stepFor(ex, it, state.prefs)), 'two')}${field('Warm-up sets', i, 'warm', it.warm ?? '', '', 'Auto')}<button class="btn small" data-act="iunit" data-i="${i}">Count ${s ? 'reps' : 'seconds'} instead</button></div></details>${i < r.items.length - 1 ? `<button class="lnk" data-act="ilink" data-i="${i}" aria-pressed="${!!it.link}">${icon('link')}<span>${it.link ? 'Superset, no rest between. Tap to split' : 'Superset with the next one'}</span></button>` : ''}</li>`; }).join('')}</ol>
    <div class="stack gap">${btn('add', 'Add exercises', r.items.length ? 'wide' : 'main wide', `data-id="${id}"`)}${r.items.length && !state.active ? btn('start', 'Start workout', 'main wide', `data-id="${id}"`) : ''}</div>${routineMap(r.items, id)}`;
}
const missing = () => top('Not found', '#/') + '<p class="muted lead">This page no longer exists.</p>';

// ---------- exercises ----------
let picker = null, filt = { q: '', group: '', muscle: '', gear: '' }, shown = 40, net = null, allYours = false;
const GEARS = { barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', cable: 'Cable', 'body only': 'Bodyweight', 'e-z curl bar': 'EZ bar', kettlebells: 'Kettlebell', bands: 'Bands', 'exercise ball': 'Exercise ball', 'medicine ball': 'Medicine ball', 'foam roll': 'Foam roller', other: 'Other' };
const relevant = () => relevance({ workouts: state.workouts, routines: state.routines, priority: state.prefs.priority, find: look, sore: soreIn });
const inRoutine = id => picker?.type === 'routine' && !!routine(picker.id)?.items.some(i => i.exId === id);
function exRow(ex) {
  const on = picker?.chosen.includes(ex.id), last = historyOf(ex.id)[0], sore = soreIn(ex.id);
  const what = [ex.prim.map(cap).join(', '), (GEARS[ex.eq] || cap(ex.eq)).toLowerCase()].filter(Boolean).join(', ');
  const line = inRoutine(ex.id) ? '<span class="was">Already in this routine</span>' : last ? `<span class="was">Last ${esc(setText(last.sets.reduce((a, b) => (b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a)), last.unit))}, ${ago(last.date)}</span>` : '';
  return `<li class="${on ? 'on' : ''}"><a href="#/exercise/${encodeURIComponent(ex.id)}">${thumb(ex)}<span class="two"><strong>${esc(nameOf(ex.id))}</strong><span>${esc(what)}</span>${line}${sore.length ? `<span class="sore">Works your ${listed(sore)}</span>` : ''}</span></a>${picker ? ib('pick', on ? 'check' : 'plus', (on ? 'Remove ' : 'Add ') + ex.name, `data-id="${esc(ex.id)}" aria-pressed="${on}"`, 'pick') : ''}</li>`;
}
const rowsOf = l => `<ul class="rows ex">${l.map(exRow).join('')}</ul>`;
function exList() {
  const me = relevant(); let { list: all, note } = cat.smart(filt, me.score);
  if (picker?.type === 'swap') { const safe = all.filter(x => !soreIn(x.id).length); all = [...safe, ...all.filter(x => soreIn(x.id).length)]; } // easy on sore areas first
  if (picker?.type === 'routine' && !filt.q.trim()) all = [...all.filter(x => !inRoutine(x.id)), ...all.filter(x => inRoutine(x.id))];
  const browse = !filt.q.trim() && picker?.type !== 'swap', yours = browse ? all.filter(x => me.yours(x) && !inRoutine(x.id)) : [], top5 = allYours ? yours : yours.slice(0, 5), rest = yours.length ? all.filter(x => !yours.includes(x)) : all;
  return `${note ? `<p class="found">${esc(note)}</p>` : ''}${yours.length ? `<h2 class="sec lh">Your exercises</h2>${rowsOf(top5)}${yours.length > top5.length ? btn('allyours', `Show all ${yours.length} of yours`, 'plain wide') : ''}<h2 class="sec lh">More exercises</h2>` : ''}${rowsOf(rest.slice(0, shown))}${rest.length > shown ? btn('moreex', `Show more (${rest.length - shown} left)`, 'wide') : ''}
    ${all.length ? '' : '<p class="muted lead">Nothing in the built-in list matches.</p>'}
    ${net ? `<h2 class="sec">From wger.de</h2>${net.busy ? '<p class="muted">Searching online</p>' : net.err ? '<p class="muted">Could not reach wger.de. Check your connection and try again.</p>' : net.list.length ? rowsOf(net.list) : '<p class="muted">No extra results online.</p>'}` : ''}
    <div class="stack gap">${filt.q.trim().length > 2 && !net ? btn('online', `Search online for “${esc(filt.q.trim())}”`, 'wide') : ''}${btn('custom', 'Create my own exercise', 'plain wide')}</div>`;
}
// Body parts with a small body map, then finer muscles if the part has several, then equipment.
function filters() {
  const g = filt.group, sub = g && GROUPS[g].length > 1 ? GROUPS[g] : [], c = (act, v, label, on) => `<button class="fc" data-act="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  return `<div class="strip parts" data-strip="p">${Object.entries(GROUPS).map(([k, l]) => `<button data-act="fgroup" data-v="${k}" aria-pressed="${g === k}"><span class="pt">${bodyThumb({ prim: g === k && filt.muscle ? [filt.muscle] : l.slice(0, k === 'Back' ? 3 : 2), sec: [] })}</span>${k}</button>`).join('')}</div>${sub.length ? `<div class="strip" data-strip="m">${c('fmus', '', `All ${g.toLowerCase()}`, !filt.muscle)}${sub.map(m => c('fmus', m, cap(m), filt.muscle === m)).join('')}</div>` : ''}<div class="strip" data-strip="g">${Object.entries(GEARS).map(([k, l]) => c('fgear', k, l, filt.gear === k)).join('')}</div>`;
}
function refilter() {
  const box = $('#filters'), at = Object.fromEntries([...box.querySelectorAll('[data-strip]')].map(e => [e.dataset.strip, e.scrollLeft])), act = document.activeElement?.dataset;
  box.innerHTML = filters(); for (const e of box.querySelectorAll('[data-strip]')) e.scrollLeft = at[e.dataset.strip] || 0;
  if (act?.act) box.querySelector(`[data-act="${act.act}"][data-v="${act.v}"]`)?.focus({ preventScroll: true });
  shown = 40; allYours = false; relist();
}
const dock = () => (picker?.chosen.length ? `<div class="dock pickd"><span class="cho" aria-hidden="true">${picker.chosen.slice(-4).map(id => thumb(look(id))).join('')}</span>${btn('pickdone', `Add ${n(picker.chosen.length, 'exercise')}`, 'main')}</div>` : '');
function viewExercises() {
  const title = !picker ? 'Exercises' : picker.type === 'map' ? 'Which exercise is it?' : picker.type === 'swap' ? 'Swap exercise' : 'Add exercises';
  return (picker ? `<header class="top">${ib('goback', 'back', 'Back')}<h1>${title}</h1></header>` : top(title)) + `<div class="find"><label class="sb">${icon('search')}<input type="search" id="q" placeholder="Search exercises" value="${esc(filt.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search ${cat.everything().length} exercises"></label></div><div id="filters">${filters()}</div><div id="list">${exList()}</div>${dock()}`;
}
function viewExercise(id) {
  const ex = look(id); if (!ex) return missing();
  const h = historyOf(id), pics = [0, 1].map(i => picture(ex, i)).filter(Boolean);
  const body = state.body.length > 0 && withBody(ex);
  const pts = h.filter(e => (e.unit || 'reps') === 'reps' && !e.light && (body || (!isAssisted(ex) && e.sets.some(s => s.w > 0)))).map(e => ({ t: e.date, v: Math.max(...e.sets.map(s => e1rm(body ? lifted(ex, s.w, bodyAt(state.body, e.date)) : s.w, s.r, s.rir || 0))) })).reverse().slice(-30);
  const on = picker?.chosen.includes(id);
  return `<header class="top">${ib('goback', 'back', 'Back')}<h1>${esc(nameOf(id))}</h1>${ib('rename', 'edit', 'Rename', `data-id="${esc(id)}"`)}</header>
    ${pics.length ? `<button class="demo" data-act="flip" aria-label="Switch between start and end position">${pics.map((p, i) => `<img src="${esc(p)}" alt="${i ? 'End' : 'Start'} position" class="${i ? '' : 'on'}">`).join('')}</button>` : ''}
    ${ex.art && ex.note ? `<p class="muted small artn">${esc(ex.note)}</p>` : ''}
    ${ex.prim.length ? `<div class="maps">${bodyMap(levelsOf(ex))}</div>` : ''}
    ${ex.alt?.length ? `<p class="muted small aka">Also called ${esc(ex.alt.slice(0, 3).join(', '))}</p>` : ''}
    <p class="tags">${ex.prim.map(m => `<b>${esc(cap(m))}</b>`).join('')}${ex.sec.map(m => `<span>${esc(cap(m))}</span>`).join('')}</p>
    <div class="stack">${picker ? btn('pickback', on ? 'Remove from selection' : picker.type === 'map' ? 'It is this one' : picker.type === 'swap' ? 'Swap to this' : 'Select this exercise', 'main wide', `data-id="${esc(id)}"`) : ''}<a class="btn wide" href="${esc(cat.videoSearch(ex))}" target="_blank" rel="noopener noreferrer">${icon('play')} Watch form videos on YouTube</a></div>
    ${ex.video ? `<video controls preload="none" playsinline src="${esc(ex.video)}"></video>` : ''}
    ${ex.steps.length ? `<h2 class="sec">How to do it</h2><ol class="steps">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${pts.length > 1 ? `<h2 class="sec">Estimated one-rep max</h2>${body ? '<p class="muted small">Your body weight is included.</p>' : ''}${line(pts)}` : ''}
    ${h.length ? `<h2 class="sec">Your sessions</h2><ul class="log">${h.slice(0, 20).map(e => `<li><span>${day(e.date)}</span><b>${e.sets.map(s => setText(s, e.unit)).join(', ')}</b>${e.note ? `<em>${esc(e.note)}</em>` : ''}</li>`).join('')}</ul>` : ''}
    ${ex.credit ? `<p class="muted small">Source: ${esc(ex.credit)}</p>` : ''}
    ${Object.hasOwn(state.custom, id) && !ex.hidden && !picker ? btn('delcustom', 'Delete this exercise', 'plain wide', `data-id="${esc(id)}"`) : ''}`;
}
function line(p, f = v => String(Math.round(v))) {
  const W = 340, H = 130, lo = Math.min(...p.map(x => x.v)), hi = Math.max(...p.map(x => x.v)), s = hi - lo || 1;
  const X = i => 8 + i * (W - 16) / (p.length - 1), Y = v => H - 30 - (v - lo) / s * (H - 60);
  const a = p[0], b = p[p.length - 1];
  return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${f(a.v)} kg to ${f(b.v)} kg"><polyline points="${p.map((x, i) => `${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join(' ')}"/><circle cx="${X(p.length - 1)}" cy="${Y(b.v)}" r="5"/><text x="8" y="${Y(a.v) - 10}">${f(a.v)} kg</text><text x="${W - 8}" y="${Y(b.v) - 12}" text-anchor="end">${f(b.v)} kg</text><text class="d" x="8" y="${H - 4}">${day(a.t)}</text><text class="d" x="${W - 8}" y="${H - 4}" text-anchor="end">${day(b.t)}</text></svg>`;
}

// ---------- sore areas: you decide, the app follows ----------
const FEEL = { ok: 'Fine', some: 'A bit off', bad: 'Hurts' };
function checkIn() {
  const a = state.active, areas = AREAS.filter(x => a.extra?.includes(x) || a.entries.some(e => soreIn(e.exId).includes(x)));
  const add = btn('painpick', areas.length ? 'Something else hurts' : 'Something hurts today?', 'plain small');
  if (!areas.length) return `<div class="feel line quiet">${add}</div>`;
  const heart = ['some', 'bad'].includes(a.feel?.chest) ? '<p class="heart">Pressure, tightness or pain in the chest that spreads, or comes with breathlessness, sweating or dizziness, is an emergency. Stop and call for help now.</p>' : '';
  const open = a.feelOpen || areas.some(x => !a.feel?.[x]);
  if (!open) return `<section class="feel line"><p>${areas.map(x => `${cap(x)}: <b class="${a.feel[x]}">${FEEL[a.feel[x]].toLowerCase()}</b>`).join(', ')}</p>${btn('feelopen', 'Change', 'plain small')}</section>${heart}`;
  return `<section class="feel box"><h2>How does it feel today?</h2>${areas.map(x => `<div class="fr"><span>${cap(x)}</span><div role="group" aria-label="${cap(x)}">${Object.keys(FEEL).map(k => `<button class="chip ${k}" data-act="feel" data-a="${x}" data-v="${k}" aria-pressed="${a.feel?.[x] === k}">${FEEL[k]}</button>`).join('')}</div></div>`).join('')}${heart}<div class="more-pain">${add}</div></section>`;
}

// ---------- ask my coach ----------
function askCoach(about = '') {
  const build = () => coachText({ state, answers: QUIZ.map(q => [q.q, answer(q.key)]), question: $('#cq').value.trim(), name: nameOf, find: look, plan: suggestion });
  dlg.innerHTML = `<h2>Ask my coach</h2><label class="f"><span>Your question</span><textarea id="cq" rows="3" maxlength="600" placeholder="Why is my bench stuck?">${esc(about)}</textarea></label><p class="small">Shares your question, answers${soreList().length ? ', sore areas' : ''}${state.body.length ? ', body weight' : ''}, routines and last 4 weeks of workouts with the app you pick. Nothing is sent before that.</p><details class="pc"><summary>See exactly what is shared</summary><pre id="cp"></pre></details><div class="stack">${navigator.share ? '<button class="btn main" value="share">Choose where to send it</button>' : ''}<button class="btn ${navigator.share ? '' : 'main'}" value="copy">Copy the text</button><button class="btn plain" value="">Cancel</button></div>`;
  $('details', dlg).ontoggle = () => { $('#cp').textContent = build(); };
  dlg.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; if (!b.value) return dlg.close('');
    const text = build();
    try { if (b.value === 'share') await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied. Paste it into a chat with your coach.'); } dlg.close('ok'); }
    catch (err) { if (err.name !== 'AbortError') toast(b.value === 'share' ? 'Sharing did not work here. Use “Copy the text”.' : 'Copying was blocked. Open “See exactly what is shared” and copy it by hand.'); }
  };
  dlg.onclose = null; dlg.returnValue = ''; dlg.showModal();
}

// ---------- workout ----------
const blank = warm => ({ w: null, r: null, rir: null, done: false, ...(warm ? { warm: true } : {}) });
/** Warm-ups for an exercise that comes after `before` in this workout. */
function warmFor(it, sug, before) {
  const ex = look(it.exId) || GONE, seen = new Set(); for (const e of before) { const x = look(e.exId); if (x && x.cat !== 'stretching' && x.cat !== 'cardio') for (const m of x.mech === 'isolation' ? x.prim : [...x.prim, ...x.sec]) seen.add(m); }
  return planWarm({ ex, unit: it.unit, top: sug.sets[0], seen, rir: TARGET_RIR[state.prefs.effort] || 0, step: stepFor(ex, it, state.prefs), floor: ex.eq === 'barbell' ? state.prefs.bar : 0, own: ownIn(ex) });
}
const ownIn = ex => (withBody(ex) ? bodyNow() || 75 : 0);
const entriesFrom = (items, before = []) => items.reduce((l, it) => [...l, entryFrom(it, [...before, ...l])], []);
function entryFrom(it, before = []) { const sug = suggestion(it), warm = it.warm ?? warmFor(it, sug, before); return { ...(it.warm === undefined ? { auto: warm } : {}), exId: it.exId, repMin: it.repMin, repMax: it.repMax, rest: it.rest, step: it.step || 0, unit: it.unit || 'reps', assisted: isAssisted(look(it.exId) || GONE), sug, sets: [...Array.from({ length: warm }, () => ({ ...blank(true), ...(it.warm === undefined ? { opt: true } : {}) })), ...Array.from({ length: it.sets }, () => blank())], note: '', hurt: false, link: it.link === true }; }
function begin(r) {
  state.active = { routineId: r?.id || null, name: r?.name || 'Workout', start: Date.now(), entries: [], rest: null, feel: {}, extra: [], light: state.light > Date.now() };
  state.active.entries = entriesFrom((r?.items || []).map(it => (state.active.light && it.sets > 1 ? { ...it, sets: it.sets - 1 } : it)));
  save(); navigator.storage?.persist?.(); go('#/workout');
}
const estep = e => stepFor(look(e.exId) || GONE, e, state.prefs);
const targets = e => liveTargets(e, estep(e), state.prefs, look(e.exId)?.eq === 'barbell' ? state.prefs.bar : 0, ownIn(look(e.exId) || GONE));
const nextSet = from => ss.next(state.active.entries, from);
const ghostR = (e, t) => (t.r === null ? `${e.repMin}-${e.repMax}` : t.r);
const PLATE = { 25: 'p25', 20: 'p20', 15: 'p15', 10: 'p10', 5: 'p5', 2.5: 'p2', 1.25: 'p1' };
function plateRow(e, i) {
  const ex = look(e.exId); if (ex?.eq !== 'barbell') return '';
  const s = e.sets.findIndex(x => !x.done && !x.opt); if (s < 0) return '';
  const w = e.sets[s].w ?? targets(e)[s].w; if (!w) return '';
  const p = plates(w, state.prefs.bar); if (!p) return `<p class="plates" data-pl="${i}"><span>${w < state.prefs.bar ? `Lighter than your ${fmt(state.prefs.bar)} kg bar` : `${fmt(w)} kg does not match standard plates`}</span></p>`;
  return `<p class="plates" data-pl="${i}"><i class="bar"></i>${p.map(x => `<i class="${PLATE[x]}"></i>`).join('')}<span>${p.length ? `Each side: ${p.map(fmt).join(' + ')}` : 'Empty bar'}</span></p>`;
}
const curCard = () => { const a = state.active; return a.entries.length ? nextSet(a.at || 0)?.i ?? -1 : -1; };
const LETTERS = 'ABCDEFGH';
let popped = ''; // the set just ticked, so only that one animates
const unitOf = ex => (isAssisted(ex) ? 'help kg' : isBodyweight(ex) ? 'added kg' : /dumbbell|kettlebell/.test(ex.eq) ? 'kg each' : 'kg');
function setRow(e, i, k, { t, last, rir, cur, letter }) {
  const s = e.sets[k], ex = look(e.exId) || GONE, w = real(e.sets.slice(0, k + 1)).length, old = !s.warm && last?.sets[w - 1], sec = e.unit === 'sec';
  const inp = (key, v, ph, label) => `<input class="sq" inputmode="${key === 'w' ? 'decimal' : 'numeric'}" data-e="${i}" data-s="${k}" data-k="${key}" value="${v === null || v === undefined ? '' : fmt(v)}" placeholder="${ph ?? ''}" enterkeyhint="${key === 'w' || (key === 'r' && rir) ? 'next' : 'done'}" autocomplete="off" maxlength="6" aria-label="${esc(nameOf(e.exId))}, ${setName(e, k)}, ${label}">`;
  return `<div class="set ${s.done ? 'ok' : ''} ${s.done && popped === `${i}.${k}` ? 'pop' : ''} ${cur ? 'cur' : ''} ${letter ? 'ss' + letter : ''} ${s.opt ? 'maybe' : ''}"><button class="no ${s.warm ? 'warm' : ''}" data-act="smenu" data-e="${i}" data-s="${k}" aria-label="Options for ${esc(nameOf(e.exId))}, ${setName(e, k)}">${letter ? `<b class="lt">${letter}</b>` : s.warm ? 'W' : w}</button><span class="was">${old ? setText(old, last.unit).replace(/ reps?$/, '') : s.opt ? 'Optional' : '-'}</span>${inp('w', s.w, t[k].w === null ? 'kg' : fmt(t[k].w), isAssisted(ex) ? 'help in kg' : 'weight in kg')}${inp('r', s.r, ghostR(e, t[k]), sec ? 'seconds' : 'reps')}${rir ? (s.warm || sec ? '<span></span>' : inp('rir', s.rir, aimRir(), 'reps left in the tank')) : ''}<button class="tick" data-act="tick" data-e="${i}" data-s="${k}" aria-pressed="${s.done}" aria-label="${esc(nameOf(e.exId))}, ${setName(e, k)} done"><i>${icon('check')}</i></button></div>`;
}
/** One exercise, or one superset shown round by round. g = indexes of its exercises. */
function block(g) {
  const all = state.active.entries, first = g[0], many = g.length > 1, es = g.map(i => all[i]);
  const done = es.every(e => e.sets.length > 0 && e.sets.every(s => s.done)), full = done || g.includes(curCard());
  if (done && !es[0].open) return `<section class="xc mini ${many ? 'ssx' : ''}" id="c${first}"><button data-act="open" data-i="${first}" aria-label="Show ${esc(es.map(e => nameOf(e.exId)).join(' and '))}, finished"><span class="ms">${es.map((e, n) => `<span class="mr">${thumb(look(e.exId) || GONE)}<span class="two"><strong>${many ? `<b class="lt l${LETTERS[n]}">${LETTERS[n]}</b> ` : ''}${esc(nameOf(e.exId))}</strong><span>${real(e.sets).map(s => setText(s, e.unit)).join(', ') || 'Warm-ups only'}</span></span></span>`).join('')}</span><i>${icon('check')}</i></button></section>`;
  const nx = full && !done ? nextSet(first) : null, effort = state.prefs.style === 'effort' && es.some(e => e.unit !== 'sec');
  const info = es.map((e, n) => ({ t: targets(e), last: historyOf(e.exId)[0], rir: effort, letter: many ? LETTERS[n] : '' }));
  const row = (n, k) => setRow(es[n], g[n], k, { ...info[n], cur: !!nx && nx.i === g[n] && nx.s === k });
  const head = es.map((e, n) => { const i = g[n], ex = look(e.exId) || GONE; return `<div class="xh ${many ? 'l' + LETTERS[n] : ''}" data-x="${i}"><a href="#/exercise/${encodeURIComponent(e.exId)}">${thumb(ex)}<span class="two"><h2>${many ? `<b class="lt">${LETTERS[n]}</b> ` : ''}${esc(nameOf(e.exId))}</h2><span>${range(e)}, ${many ? unitOf(ex) : `rest ${clock(e.rest)}`}</span></span></a>${done && !n ? ib('shut', 'up', many ? 'Fold this superset' : 'Fold this exercise', `data-i="${i}"`) : ''}${ib('emenu', 'more', 'Options for ' + nameOf(e.exId), `data-i="${i}"`)}</div>
    ${full ? `<p class="why ${e.sug.kind}" data-why="${i}">${esc(e.sug.reason)}</p>${feeling(e.exId) === 'bad' && !done ? btn('swap', 'Swap this exercise', 'small', `data-i="${i}"`) : ''}${plateRow(e, i)}${!done && withBody(ex) && Date.now() - (state.body.at(-1)?.t || 0) > 14 * 864e5 ? btn('weigh', state.body.length ? 'Update your body weight' : 'Add your body weight', 'plain small wt') : ''}` : ''}
    ${(full && !many) || e.note || e.noting ? `<textarea class="nt" data-note="${i}" rows="1" maxlength="500" placeholder="Add a note" aria-label="Note for ${esc(nameOf(e.exId))}">${esc(e.note)}</textarea>` : ''}${e.hurt ? '<p class="hurt">Marked as painful. Next time will be lighter.</p>' : ''}`; }).join('');
  const cols = `<div class="set head"><span>${many ? '' : 'Set'}</span><span>Last time</span><span>${many ? 'kg' : unitOf(look(es[0].exId) || GONE)}</span><span>${es.every(e => e.unit === 'sec') ? 'Seconds' : es.some(e => e.unit === 'sec') ? 'Reps / s' : 'Reps'}</span>${effort ? '<span>Left</span>' : ''}<span></span></div>`;
  let rows;
  if (!many) rows = es[0].sets.map((s, k) => row(0, k)).join('');
  else {
    const of = es.map(e => e.sets.map((s, k) => [s, k])), warm = of.flatMap((l, n) => l.filter(([s]) => s.warm).map(([, k]) => row(n, k))), work = of.map(l => l.filter(([s]) => !s.warm).map(([, k]) => k)), R = Math.max(...work.map(w => w.length));
    rows = (warm.length ? `<div class="round"><p>Warm-up</p>${warm.join('')}</div>` : '') + Array.from({ length: R }, (_, q) => { const mine = work.map((w, n) => (q < w.length ? row(n, w[q]) : '')).filter(Boolean); return `<div class="round ${mine.length > 1 ? 'tied' : ''}"><p>Round ${q + 1}</p>${mine.join('')}</div>`; }).join('');
  }
  return `<section class="xc ${full ? 'full' : ''} ${many ? 'ssx' : ''}" id="c${first}">${many ? `<p class="ssh">${icon('link')}<strong>Superset</strong><span>${g.map((_, n) => LETTERS[n]).join(' then ')}, then rest ${clock(ss.restOf(all, first))}</span></p>` : ''}${head}
    <div class="grid ${effort ? 'rir' : ''}">${cols}${rows}</div>
    ${full ? `<div class="cf">${btn('addset', `${icon('plus')} Add ${many ? 'round' : 'set'}`, 'soft small', `data-i="${first}"`)}${btn('addwarm', `${icon('plus')} Add warm-up`, 'soft small', `data-i="${first}"`)}</div>` : ''}</section>`;
}
function viewWorkout() {
  const a = state.active; if (!a) return top('Workout', '#/') + '<p class="muted lead">No workout in progress.</p><a class="btn main wide" href="#/">Choose a routine</a>';
  return `<header class="top stick"><a class="ib" href="#/" aria-label="Back, keeps the workout running">${icon('back')}</a><h1>${esc(a.name)}</h1>${btn('finish', 'Finish', 'main small')}</header>
    <dl class="stats"><div><dt>Time</dt><dd id="el"></dd></div><div><dt>Volume</dt><dd id="vol"></dd></div><div><dt>Sets</dt><dd id="cnt"></dd></div></dl>
    ${state.workouts.length < 3 ? '<p class="hint">Blue numbers are suggestions. Tap the tick to accept them, or type what you did.</p>' : ''}
    <div id="feel">${checkIn()}</div>${ss.groups(a.entries).map(block).join('') || '<p class="muted lead">Add your first exercise to start logging.</p>'}<div class="stack gap">${btn('addactive', `${icon('plus')} Add exercise`, 'main wide')}${btn('discard', 'Discard workout', 'plain wide danger')}</div>`;
}
// Make exercise i the current one without the page jumping under your thumb.
function focusOn(i, sel) { const old = curCard(), y = $(sel)?.getBoundingClientRect().top; state.active.at = i; return (to = sel) => { for (const k of new Set([old, i, curCard()].filter(k => k >= 0).map(k => ss.range(state.active.entries, k).a))) redraw(k); const z = $(to)?.getBoundingClientRect().top; if (y !== undefined && z !== undefined) scrollBy({ top: z - y, behavior: 'instant' }); }; }
const redraw = i => { const l = state.active.entries, { a, b } = ss.range(l, i), c = $('#c' + a); if (c) c.outerHTML = block(Array.from({ length: b - a + 1 }, (_, n) => a + n)); };
function ghosts(i) { // refresh suggestions without touching what you're typing
  const e = state.active.entries[i], t = targets(e);
  e.sets.forEach((s, k) => { const w = $(`[data-e="${i}"][data-s="${k}"][data-k="w"]`), r = $(`[data-e="${i}"][data-s="${k}"][data-k="r"]`); if (w) w.placeholder = t[k].w === null ? 'kg' : fmt(t[k].w); if (r) r.placeholder = ghostR(e, t[k]); });
  const p = $(`[data-pl="${i}"]`), html = plateRow(e, i); if (p) { if (html) p.outerHTML = html; else p.remove(); } else if (html) $(`[data-why="${i}"]`)?.insertAdjacentHTML('afterend', html);
}
let barSig = '';
function drawRest() {
  const a = state.active, l = timer.left(), here = location.hash === '#/workout';
  restBar.hidden = !a || l === null || !!picker;
  document.body.classList.toggle('resting', !restBar.hidden); document.body.classList.toggle('training', here && !!a);
  if (restBar.hidden) { barSig = ''; return; }
  const nx = a.entries.length ? nextSet(a.at || 0) : null, e = nx && a.entries[nx.i], t = e && targets(e)[nx.s], own = e && e.sets[nx.s];
  const label = nx ? `${nameOf(e.exId)}, ${setName(e, nx.s)}${(own.w ?? t.w) !== null && (own.r ?? t.r) !== null ? `: ${setText({ w: own.w ?? t.w, r: own.r ?? t.r }, e.unit)}` : ''}` : a.entries.length ? 'All sets done' : '';
  const over = l !== null && l <= 0, sig = [l === null, over, label, here].join('|');
  if (sig !== barSig) {
    barSig = sig; restBar.className = l === null ? 'idle' : over ? 'over' : 'run';
    restBar.innerHTML = l === null ? `<p class="rl">${label ? `<span>Next</span> ${esc(label)}` : ''}</p>` : `<div class="fill"></div><p class="rl"><span>${over ? 'Rest is over:' : 'Rest, then'}</span> ${esc(label)}</p><b id="cd" role="timer"></b><div class="rb">${over ? '' : btn('nudge', '−15', 'small', 'data-d="-15" aria-label="15 seconds less"') + btn('nudge', '+15', 'small', 'data-d="15" aria-label="15 seconds more"')}${here ? btn('skip', over ? 'Go' : 'Skip', 'small ink') : '<a class="btn small ink" href="#/workout">Open</a>'}</div>`;
  }
  if (l !== null) { $('#cd').textContent = clock(l); $('.fill', restBar).style.transform = `scaleX(${Math.max(0, Math.min(1, l / a.rest.total))})`; }
}
function finish() {
  const a = state.active, entries = a.entries.map(e => ({ exId: e.exId, repMin: e.repMin, repMax: e.repMax, unit: e.unit, hurt: e.hurt, ...(e.link ? { link: true } : {}), ...(['some', 'bad'].includes(feeling(e.exId)) ? { easy: true } : {}), ...(a.light ? { light: true } : {}), note: e.note.trim(), sets: e.sets.filter(s => s.done && s.r > 0).map(s => ({ w: s.w || 0, r: s.r, ...(s.rir !== null && s.rir !== undefined ? { rir: s.rir } : {}), ...(s.warm ? { warm: true } : {}) })) })).filter(e => real(e.sets).length);
  const prs = entries.filter(e => { // your body weight counts in pull-ups and dips, but needs a clear 1% so a heavy lunch is not a record
    const ex = look(e.exId) || GONE, h = hist(e.exId).filter(x => (x.unit || 'reps') === e.unit), sec = e.unit === 'sec', top = (l, kg) => Math.max(...l.map(x => (sec ? (x.w > 0 ? e1rm(x.w, x.r) : x.r) : power(ex, x, kg)))); if (!h.length) return false;
    return top(real(e.sets), withBody(ex) ? bodyNow() : null) > Math.max(...h.map(x => top(x.sets, x.kg))) * (withBody(ex) ? 1.01 : 1) + 0.01;
  }).map(e => e.exId);
  const w = { id: uid(), routineId: a.routineId, name: a.name, start: a.start, end: Date.now(), entries };
  const r = routine(a.routineId), warmOf = e => { const k = e.sets.filter(s => s.warm).length + (e.skipped || 0); return k === e.auto ? undefined : k; }; // undefined: planned by the app and left that way
  const shape = x => x.map(e => [e.exId, Array.isArray(e.sets) ? real(e.sets).length : e.sets, (Array.isArray(e.sets) ? warmOf(e) : e.warm) ?? 'auto', !!e.link].join(':')).join();
  const changed = !r || (!a.light && shape(r.items) !== shape(a.entries)); // an easy week never rewrites the routine
  timer.stop(); timer.awake(false); state.workouts.push(w); if (r) state.lastRoutineId = r.id;
  const items = a.entries.map(e => ({ exId: e.exId, sets: real(e.sets).length || 1, ...(warmOf(e) === undefined ? {} : { warm: warmOf(e) }), repMin: e.repMin, repMax: e.repMax, rest: e.rest, step: e.step, unit: e.unit, link: e.link === true }));
  const extra = a.extra || []; state.active = null; const ok = save(); summary = { w, extra, prs, items: changed ? items : null, rid: r?.id || null }; go('#/done'); if (!ok) toast(problem);
}
let summary = null;
function viewDone() {
  if (!summary) return viewTrain();
  const { w, extra, prs, items, rid } = summary, sets = w.entries.reduce((a, e) => a + real(e.sets).length, 0), vol = w.entries.reduce((a, e) => a + volume(e.exId, real(e.sets), e.unit), 0);
  return top('Workout saved') + remind() + `<dl class="stats big"><div><dt>Time</dt><dd>${Math.max(1, Math.round((w.end - w.start) / 6e4))} min</dd></div>${vol ? `<div><dt>Volume</dt><dd>${Math.round(vol).toLocaleString('en-GB')} kg</dd></div>` : ''}<div><dt>Sets</dt><dd>${sets}</dd></div></dl>
    ${prs.length ? `<div class="pr">${icon('star')}<div><p>New best</p><strong>${prs.map(p => esc(nameOf(p))).join(', ')}</strong></div></div>` : ''}
    ${extra.length ? `<section class="note"><p>Should the app ask about your ${listed(extra)} before the next workouts too?</p><div class="two-b">${btn('remember', 'Yes, ask me', 'main small')}</div></section>` : ''}
    <div class="maps">${bodyMap(heat(countSets(w.entries.map(e => ({ exId: e.exId, n: real(e.sets).length })), look), 6))}</div>
    <h2 class="sec">Next time</h2><ul class="nexts">${w.entries.map(e => { const s = suggestion({ ...e, sets: real(e.sets).length, step: (routine(rid)?.items.find(i => i.exId === e.exId) || {}).step || 0 }); return `<li><strong>${esc(nameOf(e.exId))}</strong><b class="${s.kind}">${s.sets.map(x => setText(x, e.unit)).join(', ')}</b>${s.kind === 'reps' ? '' : `<span>${esc(s.reason)}</span>`}</li>`; }).join('')}</ul>
    <div class="stack gap">${items ? btn('saveplan', rid ? 'Update the routine with today’s changes' : 'Save this as a routine', 'wide') : ''}${btn('coach', 'Ask my coach about it', 'plain wide')}<a class="btn main wide" href="#/">Done</a></div>`;
}

// ---------- progress ----------
function viewProgress() {
  const m = weeklySets(state.workouts, look), goal = sci.rules().weeklySets, pr = state.prefs.priority;
  const plan = mapView === 'plan' && state.routines.some(r => r.items.length); if (plan) { const p = planned(state.routines.flatMap(r => r.items)); for (const k in m) delete m[k]; Object.assign(m, p); }
  const dn = plan ? state.routines.reduce((o, r) => hits(planned(r.items), o), {}) : weeklyDays(state.workouts, look), got = k => (Object.hasOwn(dn, k) ? dn[k] : 0);
  const ms = [...new Set([...pr, ...Object.keys(m).sort((a, b) => m[b] - m[a])])], aims = [...new Set([...pr, ...MAIN_M])], none = aims.filter(k => !got(k)), once = aims.filter(k => got(k) === 1), max = Math.max(goal * 1.5, ...Object.values(m), 1);
  let h = top('Progress');
  if (!state.workouts.length && !state.routines.some(r => r.items.length)) return h + '<section class="empty"><h2>Nothing logged yet</h2><p>Finish a workout and your sets per muscle, history and personal bests show up here.</p></section>';
  h += `<h2 class="sec">Your body map</h2>${state.routines.some(r => r.items.length) ? `<div class="seg" role="group" aria-label="What the map shows"><button data-act="mapview" data-v="week" aria-pressed="${!plan}">Last 7 days</button><button data-act="mapview" data-v="plan" aria-pressed="${plan}">All routines once</button></div>` : ''}<div class="goal"><div class="maps">${bodyMap(heat(m, goal), { tap: true, on: mus })}</div>${mapKey('Under half', 'Over half', `${goal} sets or more`)}</div>${muscleCard(plan ? state.routines.flatMap(r => r.items.map(i => ({ exId: i.exId, n: i.sets }))) : state.workouts.filter(w => Date.now() - w.start < 7 * 864e5).flatMap(w => w.entries.map(e => ({ exId: e.exId, n: real(e.sets).length }))), `${fmt(m[mus] || 0)} of ${goal} sets${got(mus) ? `, ${n(got(mus), plan ? 'routine' : 'day')}` : ''}`, btn('mfind', `See exercises for ${mus}`, 'small'))}${once.length || none.length ? `<div class="gaps">${once.length ? `<p><b>${plan ? 'In one routine only' : 'Needs one more day'}</b>${esc(once.map(cap).join(', '))}</p>` : ''}${none.length ? `<p><b>${plan ? 'Not in your routines' : 'Needs two days'}</b>${esc(none.map(cap).join(', '))}</p>` : ''}</div>` : `<p class="gaps"><b>${plan ? 'Every main muscle is in two routines or more.' : 'Every main muscle trained twice. Nice week.'}</b></p>`}<p class="muted small">Line: ${goal} sets a week. Dots: ${plan ? 'routines that train it' : 'days trained'}, aim for two. Helper muscles count as half.</p><div class="bars">${ms.map(k => `<button data-act="mus" data-m="${esc(k)}" data-up="1" aria-pressed="${k === mus}" class="${(m[k] || 0) >= goal ? 'hit' : ''}"><span>${esc(cap(k))}${pr.includes(k) ? ' ★' : ''}</span><i><u data-w="${Math.min(100, (m[k] || 0) / max * 100)}"></u><s data-l="${goal / max * 100}"></s></i><b>${fmt(m[k] || 0)}</b><em role="img" aria-label="${got(k)} of 2 ${plan ? 'routines' : 'days'}"><i class="${got(k) > 0 ? 'on' : ''}"></i><i class="${got(k) > 1 ? 'on' : ''}"></i></em></button>`).join('') || '<p class="muted">No sets in the last 7 days.</p>'}</div>`;
  h += bodyWeight();
  const seen = [...new Set(state.workouts.slice().reverse().flatMap(w => w.entries.map(e => e.exId)))];
  h += `<h2 class="sec">Workouts</h2><ul class="rows">${state.workouts.slice(-shownW).reverse().map(w => `<li><a href="#/log/${w.id}"><strong>${esc(w.name)}</strong><span>${day(w.start)}, ${Math.max(1, Math.round((w.end - w.start) / 6e4))} min</span><span class="clip">${w.entries.map(e => `${real(e.sets).length} × ${esc(nameOf(e.exId))}`).join(', ')}</span></a></li>`).join('')}</ul>${state.workouts.length > shownW ? btn('morew', 'Show older workouts', 'wide') : ''}`;
  return h + `<h2 class="sec">Exercises you do</h2><ul class="rows">${seen.slice(0, 60).map(id => `<li><a href="#/exercise/${encodeURIComponent(id)}"><strong>${esc(nameOf(id))}</strong><span>${historyOf(id)[0].sets.map(s => setText(s, historyOf(id)[0].unit)).join(', ')}</span></a></li>`).join('')}</ul>`;
}
function bodyWeight() {
  const b = state.body, x = b.at(-1), old = x && (b.findLast(y => x.t - y.t >= 27 * 864e5) || b[0]), d = x ? Math.round((x.kg - old.kg) * 10) / 10 : 0;
  return `<h2 class="sec">Body weight</h2>${x ? `<div class="bwt"><p><strong>${fmt(x.kg)} kg</strong><span>${old === x ? ago(x.t) : `${d ? `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} kg` : 'Same'} since ${day(old.t)}`}</span></p>${btn('weigh', 'Add weight', 'small')}</div>${b.length > 1 ? line(b.slice(-26).map(y => ({ t: y.t, v: y.kg })), fmt) : ''}` : `<div class="bwt"><p><span>Makes your pull-up and dip numbers fairer. Once a week is enough.</span></p>${btn('weigh', 'Add weight', 'small')}</div>`}`;
}
let shownW = 5, mapView = 'week';
function viewLog(id) {
  const w = state.workouts.find(x => x.id === id); if (!w) return missing();
  return top(w.name, '#/progress') + `<p class="muted lead">${day(w.start)}. Tap a number to correct it.</p>${w.entries.map((e, i) => `<section class="card"><h2>${esc(nameOf(e.exId))}</h2><div class="fix">${e.sets.map((s, k) => `<span class="no">${s.warm ? 'W' : real(e.sets.slice(0, k + 1)).length}</span><input class="sq" inputmode="decimal" data-log="${i}" data-s="${k}" data-k="w" value="${fmt(s.w)}" aria-label="Set ${k + 1} weight"><input class="sq" inputmode="numeric" data-log="${i}" data-s="${k}" data-k="r" value="${s.r}" aria-label="Set ${k + 1} ${e.unit === 'sec' ? 'seconds' : 'reps'}">`).join('')}</div>${e.note ? `<p class="mynote">${esc(e.note)}</p>` : ''}</section>`).join('')}${btn('delw', 'Delete this workout', 'plain wide', `data-id="${id}"`)}`;
}

// ---------- bring in another app's workouts ----------
let inc = null, incErr = '';
async function openExport(read) { inc = null; incErr = ''; try { startImport(await read()); } catch (err) { inc = null; incErr = err.message; } }
/** A file sent from another app's Share menu: the service worker left it here. It is only read, you still confirm on the next screen. */
async function takeShared() {
  if (location.hash !== '#/shared') return;
  await openExport(async () => { const c = await caches.open('nextset-share'), r = await c.match('file'); await c.delete('file'); if (!r) throw new Error('No file arrived. Share it to Next Set again.'); return r.text(); });
  history.replaceState(null, '', '#/import');
}
function startImport(text, lbs) {
  const x = readExport(text, lbs), names = new Map(), list = cat.everything();
  for (const w of x.workouts) for (const e of w.entries) names.set(e.name, (names.get(e.name) || 0) + 1);
  const old = inc?.text === text ? new Map(inc.names.map(q => [q.name, q])) : new Map();
  inc = { ...x, text, lbs, routines: inc?.routines ?? true, names: [...names].sort((a, b) => b[1] - a[1]).map(([name, count]) => old.get(name) || { name, count, ...match(name, list) }) };
  const has = new Set(state.workouts.map(w => Math.round(w.start / 6e4))); inc.fresh = inc.workouts.filter(w => !has.has(Math.round(w.start / 6e4)));
}
const HOWTO = 'In Hevy, open Profile, Settings, Export &amp; Import Data, Export Data, then Export Workouts. In the share menu, choose Next Set. There is no need to save the file first.';
const pickCsv = (label, cls = '') => `<label class="btn wide ${cls}">${label}<input type="file" id="csv" accept="${CSV}" hidden></label>`;
const CSV = '.csv,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,application/octet-stream,text/plain';
function viewImport() {
  if (!inc) return top('Bring in workouts', '#/coach') + `<p class="lead">${esc(incErr || 'Choose the file again from the Coach tab.')}</p><p class="muted">${HOWTO}</p><div class="stack gap">${pickCsv('Choose a file', 'main')}</div>`;
  const n1 = inc.fresh.length, w = inc.workouts, check = inc.names.filter(x => !x.sure).length;
  const row = (x, i) => { const ex = x.id && look(x.id); return `<li><div class="im"><strong>${esc(x.name)}</strong><span>${ex ? `${thumb(ex)}<span>${esc(nameOf(x.id))}</span>` : '<span>Kept as your own exercise</span>'}</span></div>${btn('impick', 'Change', 'soft small', `data-i="${i}"`)}</li>`; };
  const all = inc.names.map(row), need = all.filter((_, i) => !inc.names[i].sure), sure = all.filter((_, i) => inc.names[i].sure);
  return top(`Bring in from ${inc.source}`, '#/coach') + `<p class="lead"><b>${n(n1, 'workout')}</b>, ${day(w[0].start)} to ${day(w.at(-1).start)}.${n1 < w.length ? ` ${n(w.length - n1, 'workout')} already in the app will be skipped.` : ''} Nothing you have here is removed.</p>
    ${inc.unsure ? `<div class="seg" role="group" aria-label="Weight unit in the file"><button data-act="imunit" data-v="" aria-pressed="${!inc.lbs}">Weights in kg</button><button data-act="imunit" data-v="1" aria-pressed="${!!inc.lbs}">Weights in lb</button></div>` : ''}
    ${need.length ? `<h2 class="sec">Check ${check === 1 ? 'this one' : `these ${check}`}</h2><p class="muted small">Is each one the same exercise? Change it if not.</p><ul class="rows imx">${need.join('')}</ul>` : ''}
    ${sure.length ? `<details class="fold"><summary>${n(sure.length, 'exercise')} matched</summary><div><ul class="rows imx">${sure.join('')}</ul></div></details>` : ''}
    <label class="tg"><span>Create my routines too<small>From the workouts you did in the last 6 weeks of the file</small></span><input type="checkbox" role="switch" id="imr" ${inc.routines ? 'checked' : ''}></label>
    <div class="stack gap">${n1 ? btn('imgo', `Add ${n(n1, 'workout')}`, 'main wide') : '<p class="muted">Everything in this file is already here.</p>'}<a class="btn plain wide" href="#/coach">Cancel</a></div>`;
}
function doImport() {
  const ids = new Map(), before = JSON.stringify(state);
  for (const x of inc.names) { if (x.id) { keep(x.id); ids.set(x.name, x.id); continue; } const same = Object.values(state.custom).find(c => c.name === x.name && !c.hidden), id = same?.id || 'my-' + uid(); if (!same) state.custom[id] = { id, name: x.name, eq: 'other', mech: 'compound', force: '', cat: 'strength', prim: [], sec: [], steps: [], img: 0, pics: [], video: '', credit: '' }; ids.set(x.name, id); }
  const recent = new Map(); for (const w of inc.workouts) for (const e of w.entries) if (e.unit === 'reps') { const id = ids.get(e.name); recent.set(id, [...(recent.get(id) || []), ...e.sets.filter(s => !s.warm && !s.drop).map(s => s.r)].slice(-12)); }
  const defs = (id, unit) => { const d = defaultsFor(look(id) || GONE, state.prefs, sci.rules()); if (unit === 'sec') return { ...d, unit, repMin: 20, repMax: 60 }; const [repMin, repMax] = rangeFrom(recent.get(id) || [], d.unit === 'reps' ? d : { repMin: 8, repMax: 12 }); return { ...d, unit: 'reps', repMin, repMax }; };
  for (const w of inc.fresh) state.workouts.push({ id: uid(), routineId: null, name: w.name, start: w.start, end: w.end, entries: w.entries.map(e => { const id = ids.get(e.name), d = defs(id, e.unit); return { exId: id, repMin: d.repMin, repMax: d.repMax, unit: e.unit, hurt: false, note: e.note, ...(e.link ? { link: true } : {}), sets: e.sets.map(({ drop, ...s }) => s) }; }) });
  state.workouts.sort((a, b) => a.start - b.start);
  let made = 0;
  if (inc.routines) {
    const from = inc.workouts.at(-1).start - 42 * 864e5, latest = new Map(); for (const w of inc.workouts) if (w.start >= from) latest.set(w.name, w);
    for (const w of [...latest.values()].slice(-10)) if (!state.routines.some(r => r.name === w.name)) { const id = uid(), items = w.entries.map(e => { const x = ids.get(e.name), k = e.sets.filter(s => !s.warm && !s.drop).length; return { exId: x, ...defs(x, e.unit), sets: Math.min(12, Math.max(1, k)), warm: Math.min(4, e.sets.filter(s => s.warm).length), step: 0, link: e.link }; }); state.routines.push({ id, name: w.name, items }); made++; for (const q of state.workouts) if (q.name === w.name && !q.routineId) q.routineId = id; state.lastRoutineId = id; }
  }
  if (!save()) { Object.assign(state, JSON.parse(before)); save(); return toast('Not enough storage on this device for this file. Nothing was added.'); }
  const k = inc.fresh.length; inc = null; refreshActive(); location.replace('#/progress'); toast(`Added ${n(k, 'workout')}${made ? ` and ${n(made, 'routine')}` : ''}.`);
}

// ---------- coach ----------
let feed = null;
const toggle = (k, label, hint) => `<label class="tg"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" role="switch" data-pref="${k}" ${state.prefs[k] ? 'checked' : ''}></label>`;
const fold = (title, body) => `<details class="fold"><summary>${title}</summary><div>${body}</div></details>`;
function viewCoach() {
  const p = state.prefs, r = state.rules, L = sci.latest, names = { barbell: 'Barbell', dumbbell: 'Dumbbell', cable: 'Cable', machine: 'Machine', other: 'Other' };
  return top('Coach') + `<div class="stack ask-c">${btn('coach', 'Ask my coach', 'main wide')}</div>` + (sci.pending() ? `<section class="hero"><p>Rules version ${L.version}, ${esc(L.updated)}</p><h2>New training rules to check</h2><ul class="plain">${(L.changes || []).map(c => `<li>${esc(c)}</li>`).join('')}</ul><div class="stack">${btn('accept', 'Use the new rules', 'main wide')}${btn('skiprules', 'Keep my current rules', 'plain wide')}</div></section>` : '') +
  `<h2 class="sec">How you progress</h2><ul class="rows">${QUIZ.map((q, i) => `<li><button class="row" data-act="q1" data-i="${i}"><strong>${esc(answer(q.key))}</strong><span>${q.q}</span></button></li>`).join('')}</ul><div class="stack gap">${btn('requiz', 'Answer all the questions again', 'plain wide')}</div>
  <h2 class="sec">Settings</h2>${fold('Your gym', `<p class="muted small">Smallest weight jump you can make, in kg.</p><div class="fs">${Object.keys(names).map(k => `<label class="f"><span>${names[k]}</span><input inputmode="decimal" data-stepk="${k}" value="${fmt(p.steps[k])}"></label>`).join('')}<label class="f"><span>Bar weight</span><input inputmode="decimal" data-bar value="${fmt(p.bar)}"></label></div>`)}${fold('Rest alerts and screen', `${toggle('sound', 'Beep when rest ends')}${toggle('vibrate', 'Vibrate when rest ends')}${toggle('notify', 'Notify me in other apps', 'Android may delay this if the phone is locked')}${toggle('awake', 'Keep the screen on')}${toggle('dark', 'Dark theme')}`)}${fold('Why these suggestions', `${((L && L.version === (r?.version ?? 1) ? L.principles : r?.principles) || L?.principles || []).map(x => `<details class="pc"><summary>${esc(x.title)}</summary><p>${esc(x.app)}</p>${/^https:\/\//.test(x.url || '') ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.source)}</a>` : ''}</details>`).join('')}<p class="muted small">Rules version ${r?.version ?? 1}. They only change when you accept an update.</p>`)}${fold('New studies', `<p class="muted small">Latest reviews on lifting, from Europe PMC. Reading only: they do not change your numbers.</p><div id="feed">${feedHtml()}</div>`)}${fold('Backup and data', `<p class="muted small">Saved only on this device. Clearing browser data deletes it, so back it up now and then. ${state.backup.at ? `Last backup: ${ago(state.backup.at)}.` : 'No backup yet.'}</p><div class="stack">${btn('backup', 'Back up now', 'wide')}${btn('bring', 'Bring in workouts from Hevy, Strong or FitNotes', 'wide')}<label class="btn wide">Import a backup<input type="file" id="imp" accept="application/json,.json,text/plain,.txt" hidden></label>${btn('erase', 'Erase everything', 'plain wide')}</div>`)}<p class="credits">Drawings and <a href="https://repdb.co" target="_blank" rel="noopener noreferrer">exercise data by RepDB (repdb.co)</a>. More exercises: Free Exercise DB (public domain), exercises-dataset (MIT), wger (CC BY-SA) and <a href="https://movekit.com" target="_blank" rel="noopener noreferrer">MoveKit</a> nicknames (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>). Body map: react-native-body-highlighter (MIT).</p>`;
}
const feedHtml = () => (!feed ? '<p class="muted">Loading</p>' : !feed.list.length ? `<p class="muted">${feed.failed ? 'Could not load studies. Check your connection.' : 'Nothing new.'}</p>` : `<ul class="rows">${feed.list.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(s.title)}</strong><span>${esc(s.journal)}, ${esc(s.date)}</span></a></li>`).join('')}</ul>`);

// ---------- routing ----------
const TABS = [['#/', 'Train', 'train'], ['#/exercises', 'Exercises', 'list'], ['#/progress', 'Progress', 'chart'], ['#/coach', 'Coach', 'coach']];
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const paint = () => { document.documentElement.classList.toggle('light', !state.prefs.dark); $('meta[name=theme-color]').content = state.prefs.dark ? '#161A20' : '#EEF1F4'; };
// One damaged entry must never lock you out of the app or your backup.
function screen(view, arg) {
  try { return view(arg); }
  catch (err) { console.error(err); return top('Something went wrong') + `<p class="muted lead">This screen could not be shown. Your log is still on this device. Save a backup first, then try again.</p><div class="stack">${btn('backup', 'Save a backup', 'main wide')}<label class="btn wide">Import a backup<input type="file" id="imp" accept="application/json,.json,text/plain,.txt" hidden></label>${btn('erase', 'Erase everything', 'plain wide')}</div>`; }
}
let lastHash = null; const scrolls = {};
function render() {
  const h = location.hash || '#/', [, page, raw] = h.split('/'); let arg = ''; try { arg = decodeURIComponent(raw || ''); } catch {}
  if (picker && page !== 'exercises' && page !== 'exercise') picker = null;
  if (!state.prefs.done && page !== 'quiz') { quizAt = 0; quizOne = false; location.replace('#/quiz'); return; }
  if (lastHash && lastHash !== h) { scrolls[lastHash] = scrollY; mus = ''; }
  const V = { '': viewTrain, quiz: viewQuiz, routine: viewRoutine, exercises: viewExercises, exercise: viewExercise, workout: viewWorkout, done: viewDone, progress: viewProgress, log: viewLog, coach: viewCoach, import: viewImport };
  paint(); app.className = 'v-' + (page || 'train');
  app.innerHTML = (problem ? `<p class="note bad">${esc(problem)}</p>` : '') + screen(Object.hasOwn(V, page || '') ? V[page || ''] : missing, arg);
  app.querySelectorAll('[data-w]').forEach(e => { e.style.width = e.dataset.w + '%'; }); app.querySelectorAll('[data-l]').forEach(e => { e.style.left = e.dataset.l + '%'; });
  const same = lastHash === h; if (!same) scrollTo(0, ['exercises', 'workout'].includes(page) ? scrolls[h] || 0 : 0); lastHash = h;
  nav.hidden = ['quiz', 'workout', 'done', 'import'].includes(page) || !!picker;
  nav.innerHTML = TABS.map(([t, l, i]) => `<a href="${t}" ${(t === '#/' ? ['', 'routine'].includes(page) : t === '#/exercises' ? /^exercise/.test(page) : t === '#/progress' ? ['progress', 'log'].includes(page) : t === h) ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a>`).join('');
  timer.awake(page === 'workout' && !!state.active);
  if (page === 'coach' && !feed) sci.studies().then(f => { feed = f; const el = $('#feed'); if (el) el.innerHTML = feedHtml(); });
  tick();
}
function tick() {
  const el = $('#el'), a = state.active;
  if (el && a) {
    const m = Math.floor((Date.now() - a.start) / 6e4), all = a.entries.flatMap(e => real(e.sets).map(x => [x, e])), ok = all.filter(([x]) => x.done);
    const set = (q, v) => { const x = $(q); if (x.textContent !== v) x.textContent = v; };
    set('#el', m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`); set('#cnt', `${ok.length} of ${all.length}`);
    set('#vol', `${Math.round(ok.reduce((v, [x, e]) => v + volume(e.exId, [x], e.unit), 0)).toLocaleString('en-GB')} kg`);
  }
  drawRest();
}
const relist = () => { const l = $('#list'); if (l) l.innerHTML = exList(); };

// ---------- actions ----------
const curRoutine = () => routine(decodeURIComponent(location.hash.split('/')[2] || ''));
function choose(id) {
  if (picker.type === 'map') { keep(id); Object.assign(inc.names[picker.i], { id, sure: true }); picker = null; history.go(location.hash.startsWith('#/exercise/') ? -2 : -1); return true; }
  if (picker.type === 'swap') { keep(id); const a = state.active, old = a.entries[picker.i], ex = look(id); a.entries[picker.i] = entryFrom({ exId: id, ...defaultsFor(ex, state.prefs, sci.rules()), sets: real(old.sets).length || 1 }, a.entries.slice(0, picker.i)); a.entries[picker.i].link = old.link; picker = null; save(); history.go(location.hash.startsWith('#/exercise/') ? -2 : -1); return true; }
  const c = picker.chosen, i = c.indexOf(id); if (i < 0) c.push(id); else c.splice(i, 1);
}
const A = {
  qpick(d) { state.prefs[QUIZ[quizAt].key] = d.v; save(); A.qnext(); },
  qmulti(d) { const p = state.prefs[QUIZ[quizAt].key], i = p.indexOf(d.v); i < 0 ? p.push(d.v) : p.splice(i, 1); save(); render(); },
  qnext() { if (quizOne) { quizOne = false; refreshActive(); go('#/coach'); return; } if (++quizAt >= QUIZ.length) { const first = !state.prefs.done; quizAt = 0; state.prefs.done = true; save(); refreshActive(); go(first ? '#/' : '#/coach'); } else { render(); scrollTo(0, 0); } },
  qback() { quizAt--; render(); }, q1(d) { quizAt = +d.i; quizOne = true; go('#/quiz'); }, requiz() { quizAt = 0; quizOne = false; go('#/quiz'); },
  start(d) { if (state.active) return go('#/workout'); const r = routine(d.id); if (r) begin(r); }, freestyle() { begin(null); },
  newroutine() { const r = { id: uid(), name: `Routine ${state.routines.length + 1}`, items: [] }; state.routines.push(r); save(); go('#/routine/' + r.id); },
  async rmenu(d) {
    const i = state.routines.findIndex(r => r.id === d.id), v = await ask('Routine options', '', [{ label: 'Duplicate', value: 'dup' }, ...(i ? [{ label: 'Move earlier in the rotation', value: 'up' }] : []), { label: 'Delete routine', value: 'del', cls: 'red' }, { label: 'Cancel', value: null, cls: 'plain' }]);
    if (v === 'dup') { const c = structuredClone(state.routines[i]); c.id = uid(); c.name = (c.name + ' copy').slice(0, 60); state.routines.splice(i + 1, 0, c); save(); go('#/routine/' + c.id); }
    if (v === 'up') { state.routines.splice(i - 1, 0, state.routines.splice(i, 1)[0]); save(); toast('Moved earlier.'); }
    if (v === 'del' && await ask('Delete this routine?', 'Your past workouts stay in Progress.', [{ label: 'Delete routine', value: 1, cls: 'red' }, { label: 'Keep it', value: null }])) { state.routines.splice(i, 1); save(); go('#/'); }
  },
  bring() { inc = null; incErr = 'Your past workouts, so suggestions start from your real numbers.'; go('#/import'); },
  impick(d) { const x = inc.names[+d.i]; picker = { type: 'map', i: +d.i, chosen: [], back: '#/import' }; openPicker(); filt.q = x.name.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim(); if (!cat.smart(filt).list.length) filt.q = filt.q.split(' ').slice(0, 2).join(' '); },
  imunit(d) { startImport(inc.text, !!d.v); render(); }, imgo() { doImport(); },
  imove(d) { ss.move(curRoutine().items, +d.i, +d.d); save(); render(); },
  ilink(d) { const it = curRoutine().items[+d.i]; it.link = !it.link; save(); const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); },
  idel(d) { ss.remove(curRoutine().items, +d.i); save(); render(); },
  iunit(d) { const it = curRoutine().items[+d.i], s = it.unit === 'sec'; Object.assign(it, s ? { unit: 'reps', repMin: 8, repMax: 12 } : { unit: 'sec', repMin: 20, repMax: 60 }); save(); render(); },
  add(d) { picker = { type: 'routine', id: d.id, chosen: [], back: '#/routine/' + d.id }; openPicker(); },
  addactive() { picker = { type: 'active', chosen: [], back: '#/workout' }; openPicker(); },
  pick(d) { if (choose(d.id)) return; relist(); $('.pickd')?.remove(); app.insertAdjacentHTML('beforeend', dock()); }, pickback(d) { if (!choose(d.id)) history.back(); },
  pickdone() {
    const p = picker, items = p.chosen.map(id => { keep(id); return { exId: id, step: 0, ...defaultsFor(look(id), state.prefs, sci.rules()) }; }); picker = null;
    if (p.type === 'routine') routine(p.id)?.items.push(...items); else state.active?.entries.push(...entriesFrom(items, state.active.entries)); save(); history.back();
  },
  fgroup(d) { filt.group = filt.group === d.v ? '' : d.v; filt.muscle = ''; refilter(); }, fmus(d) { filt.muscle = d.v; refilter(); }, fgear(d) { filt.gear = filt.gear === d.v ? '' : d.v; refilter(); },
  allyours() { allYours = true; relist(); },
  moreex() { shown += 60; relist(); }, morew() { shownW += 30; render(); },
  async online() { const q = filt.q.trim(); net = { busy: true }; relist(); try { const list = (await cat.searchOnline(q)).filter(x => !cat.find(x.id) || cat.find(x.id).hidden); list.forEach(x => online.set(x.id, x)); net = { list }; } catch { net = { err: true }; } if (filt.q.trim() !== q) net = null; relist(); },
  async custom() {
    dlg.innerHTML = `<h2>Create an exercise</h2><label class="f"><span>Name</span><input id="cn" maxlength="80" value="${esc(filt.q)}"></label><label class="f"><span>Main muscle</span><select id="cm">${cat.MUSCLES.map(m => `<option value="${m}">${cap(m)}</option>`).join('')}</select></label><label class="f"><span>Equipment</span><select id="cg">${cat.GEAR.map(m => `<option value="${m}">${cap(m === 'body only' ? 'bodyweight' : m)}</option>`).join('')}</select></label><div class="stack"><button class="btn main" value="ok">Create exercise</button><button class="btn plain" value="">Cancel</button></div>`;
    dlg.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.value && !$('#cn').value.trim()) { $('#cn').focus(); return; } dlg.close(b.value); };
    dlg.onclose = () => { if (dlg.returnValue !== 'ok') return; const id = 'my-' + uid(); state.custom[id] = { id, name: $('#cn').value.trim(), eq: $('#cg').value, mech: 'compound', force: '', cat: 'strength', prim: [$('#cm').value], sec: [], steps: [], img: 0, pics: [], video: '', credit: '' }; save(); filt = { q: '', group: '', muscle: '', gear: '' }; if (picker) { if (choose(id)) return; } render(); toast('Exercise created.'); };
    dlg.returnValue = ''; dlg.showModal();
  },
  async delcustom(d) { if (state.active?.entries.some(e => e.exId === d.id)) return toast('It is in your current workout. Finish that first.'); if (await ask('Delete this exercise?', 'It is also removed from your routines. Logged sets stay.', [{ label: 'Delete exercise', value: 1, cls: 'red' }, { label: 'Keep it', value: null }])) { state.custom[d.id].hidden = true; state.routines.forEach(r => { r.items = r.items.filter(i => i.exId !== d.id); }); save(); go('#/exercises'); } },
  flip(d, el) { el.querySelectorAll('img').forEach(i => el.children.length > 1 && i.classList.toggle('on')); }, goback() { history.length > 1 ? history.back() : go('#/exercises'); },
  tick(d) {
    const i = +d.e, a = state.active, e = a.entries[i], s = e.sets[+d.s]; let k = +d.s; const at = key => $(`[data-e="${i}"][data-s="${k}"][data-k="${key}"]`);
    const show = focusOn(i, `.tick[data-e="${i}"][data-s="${k}"]`);
    if (s.done) { s.done = false; save(); show(); tick(); return; }
    const t = targets(e)[k], w = s.w ?? t.w, r = s.r ?? t.r;
    if (w === null) { toast('Type the weight first.'); at('w').focus(); return; }
    if (!r) { toast(e.unit === 'sec' ? 'Type the seconds first.' : 'Type the reps first.'); at('r').focus(); return; }
    const past = s.warm ? 0 : e.sets.slice(0, k).filter(x => x.warm && !x.done).length;
    if (past) { e.sets = e.sets.filter((x, q) => q > k || !x.warm || x.done); e.skipped = (e.skipped || 0) + past; k -= past; } // you started for real: warm-ups left open were skipped
    Object.assign(s, { w, r, done: true }); delete s.opt; popped = `${i}.${k}`; if (state.prefs.style === 'effort' && s.rir === null && !s.warm) s.rir = aimRir();
    document.activeElement?.blur?.(); const nx = nextSet(i), g = ss.range(a.entries, i); for (let q = g.a; q <= g.b; q++) a.entries[q].open = false; show(`.tick[data-e="${i}"][data-s="${k}"]`);
    if (nx && (nx.i < g.a || nx.i > g.b)) $('#c' + ss.range(a.entries, nx.i).a)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    // In a superset you go straight to the partner; the rest comes after the round.
    if (!nx || ss.straightOn(a.entries, i, k, nx)) timer.stop();
    else { const rest = ss.restOf(a.entries, i); timer.start(s.warm ? Math.min(60, rest) : rest, `${nameOf(a.entries[nx.i].exId)}, ${setName(a.entries[nx.i], nx.s)}`); }
    save(); tick();
  },
  open(d) { state.active.entries[+d.i].open = true; save(); redraw(+d.i); }, shut(d) { state.active.entries[+d.i].open = false; save(); redraw(+d.i); },
  addwarm(d) { const l = state.active.entries, { a, b } = ss.range(l, +d.i); if (l.slice(a, b + 1).some(e => e.sets.filter(x => x.warm).length >= 4)) return toast('Four warm-up sets is the most.'); const show = focusOn(+d.i, `.xh[data-x="${a}"]`); for (const e of l.slice(a, b + 1)) { for (const x of e.sets) delete x.opt; const k = e.sets.findIndex(x => !x.warm); e.sets.splice(k < 0 ? e.sets.length : k, 0, blank(true)); } save(); show(); tick(); },
  async smenu(d) {
    const e = state.active.entries[+d.e], k = +d.s, s = e.sets[k], only = !s.warm && real(e.sets).length < 2;
    const v = await ask(cap(setName(e, k)), only ? 'This is your only real set, so it has to stay.' : 'Warm-ups are saved but never change your suggestions.', [...(only ? [] : [{ label: s.warm ? 'Make it a normal set' : 'Make it a warm-up', value: 'warm' }, { label: s.done ? 'Remove this set and what you logged' : 'Remove this set', value: 'del', cls: 'red' }]), { label: 'Close', value: null, cls: 'plain' }]);
    if (v === 'warm') { if (s.warm) { delete s.warm; delete s.opt; } else { s.warm = true; s.rir = null; } } else if (v === 'del') e.sets.splice(k, 1); else return;
    save(); redraw(+d.e); tick();
  },
  rename(d) {
    const own = look(d.id)?.name || ''; dlg.innerHTML = `<h2>Rename exercise</h2><label class="f"><span>Name</span><input id="nn" maxlength="60" value="${esc(nameOf(d.id))}" autocomplete="off"></label><p class="small">Leave it empty to go back to “${esc(own)}”.</p><div class="stack"><button class="btn main" value="ok">Save name</button><button class="btn plain" value="">Cancel</button></div>`;
    dlg.onclick = ev => { const b = ev.target.closest('button'); if (b) dlg.close(b.value); };
    dlg.onclose = () => { if (dlg.returnValue !== 'ok') return; const v = $('#nn').value.trim(); if (!v || v === own) delete state.names[d.id]; else { keep(d.id); state.names[d.id] = v; } save(); render(); }; dlg.returnValue = ''; dlg.showModal(); $('#nn').select();
  },
  mus(d) { // choose a muscle on a map or in the list, tap again to close
    if (!pickable(d.m)) return; mus = mus === d.m ? '' : d.m; const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' });
    if (d.up && mus) $('.maps').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  },
  mfind() { const m = mus; picker = null; openPicker(m); },
  madd(d) { const m = mus; picker = { type: 'routine', id: d.id, chosen: [], back: '#/routine/' + d.id }; openPicker(m); },
  mapview(d) { mapView = d.v; const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); },
  backup, later() { state.backup.snooze = unsaved() + 3; save(); render(); },
  addset(d) { const l = state.active.entries, { a, b } = ss.range(l, +d.i), show = focusOn(+d.i, `.xh[data-x="${a}"]`); for (const e of l.slice(a, b + 1)) e.sets.push(blank()); save(); show(); tick(); },
  async emenu(d) {
    const i = +d.i, a = state.active, e = a.entries[i];
    const v = await ask(nameOf(e.exId), '', [...(i !== curCard() && e.sets.some(s => !s.done) ? [{ label: 'Do this one now', value: 'now', cls: 'main' }] : []), { label: 'How to do it', value: 'how' }, { label: 'Rename', value: 'name' }, { label: 'Ask my coach about it', value: 'coach' }, { label: 'Swap for another exercise', value: 'swap' }, ...(ss.isLinked(a.entries, i) ? [{ label: 'Split the superset', value: 'split' }, { label: 'Add a note', value: 'note' }] : []), ...(i < a.entries.length - 1 && !e.link ? [{ label: `Superset with ${nameOf(a.entries[i + 1].exId)}`, value: 'link' }] : []), ...(i ? [{ label: 'Move up', value: -1 }] : []), ...(i < a.entries.length - 1 ? [{ label: 'Move down', value: 1 }] : []), { label: e.hurt ? 'It no longer hurts' : 'This hurt today', value: 'hurt' }, { label: 'Remove from workout', value: 'del', cls: 'red' }, { label: 'Close', value: null, cls: 'plain' }]);
    if (v === 'now') { const show = focusOn(i, `.xh[data-x="${i}"]`); save(); show(); tick(); }
    if (v === 'coach') askCoach(`About ${nameOf(e.exId)}: `);
    if (v === 'name') A.rename({ id: e.exId });
    if (v === 'how') go('#/exercise/' + encodeURIComponent(e.exId));
    if (v === 'swap') A.swap({ i });
    if (v === 1 || v === -1) { const at = a.entries[a.at]; ss.move(a.entries, i, v); a.at = Math.max(0, a.entries.indexOf(at)); save(); render(); }
    if (v === 'link') { e.link = true; a.at = i; save(); render(); }
    if (v === 'split') { const g = ss.range(a.entries, i); for (let k = g.a; k <= g.b; k++) a.entries[k].link = false; save(); render(); }
    if (v === 'note') { e.noting = true; save(); redraw(i); $(`[data-note="${i}"]`)?.focus(); }
    if (v === 'hurt') { e.hurt = !e.hurt; save(); redraw(i); }
    if (v === 'del') { if (e.sets.some(s => s.done) && !await ask('Remove this exercise?', 'The sets you ticked for it will be lost.', [{ label: 'Remove', value: 1, cls: 'red' }, { label: 'Keep it', value: null }])) return; ss.remove(a.entries, i); a.at = 0; save(); render(); }
  },
  async swap(d) {
    const i = +d.i, e = state.active.entries[i]; if (e.sets.some(s => s.done) && !await ask('Swap this exercise?', 'The sets you ticked for it will be lost.', [{ label: 'Swap anyway', value: 1, cls: 'red' }, { label: 'Keep it', value: null }])) return;
    picker = { type: 'swap', i, chosen: [], back: '#/workout' }; const own = look(e.exId)?.prim[0] || '', safe = m => cat.search({ muscle: m }).some(x => !soreIn(x.id).length && x.cat === 'strength');
    const legs = ['hamstrings', 'glutes', 'quadriceps', 'calves'], near = [own, ...(legs.includes(own) ? legs : []), ...(look(e.exId)?.sec || [])];
    openPicker(feeling(e.exId) !== 'bad' ? own : near.find(safe) || '');
  },
  feel(d) { const a = state.active; (a.feel ||= {})[d.a] = d.v; a.feelOpen = false; refreshActive(); render(); },
  ckpick(d) { picks[d.k] = d.id; const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); },
  cklater(d) { state.checks[d.k] = Date.now(); save(); render(); toast('Okay, nothing changed. It stays quiet about this for 4 weeks.'); },
  ckapply(d) {
    const s = checks().find(x => x.key === d.k); if (!s) return render();
    if (s.type === 'swap') keep(d.id); const ok = applyReview(state, s, d.id); state.checks[d.k] = Date.now(); save(); render();
    toast(s.type === 'ease' ? 'Easy week started. Your routines stay the same.' : ok ? 'Routine updated. You can change it back in the routine editor.' : 'That exercise is already in the routine, so nothing changed.');
  },
  endlight() { state.light = Date.now() - 1; save(); render(); toast('Back to your normal weights.'); },
  weigh() {
    const x = state.body.at(-1), today = x && new Date(x.t).toDateString() === new Date().toDateString();
    dlg.innerHTML = `<h2>Your body weight</h2><label class="f"><span>Weight in kg</span><input id="kg" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="${x ? fmt(x.kg) : ''}"></label><p class="small">Counts in pull-ups, chin-ups and dips, where you lift your own weight.${x ? ` Last: ${fmt(x.kg)} kg, ${ago(x.t)}.` : ''}</p><div class="stack"><button class="btn main" value="ok">Save weight</button>${x ? '<button class="btn" value="del">Remove the last one</button>' : ''}<button class="btn plain" value="">Cancel</button></div>`;
    const read = () => { const v = number($('#kg').value); return v !== null && v >= 25 && v <= 300 ? Math.round(v * 10) / 10 : null; };
    const end = v => { if (v === 'ok' && read() === null) { toast('Type your weight in kg, from 25 to 300.'); $('#kg').focus(); return; } dlg.close(v); };
    $('#kg').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); end('ok'); } };
    dlg.onclick = e => { const b = e.target.closest('button'); if (b) end(b.value); else if (e.target === dlg) dlg.close(''); };
    dlg.onclose = () => { const v = dlg.returnValue; if (!v) return; if (v === 'del' || today) state.body.pop(); if (v === 'ok') state.body.push({ t: Date.now(), kg: read() }); refreshActive(); const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); toast(v === 'ok' ? 'Weight saved.' : 'Removed.'); };
    dlg.returnValue = ''; dlg.showModal(); $('#kg').focus();
  },
  painpick() {
    const a = state.active, picked = new Set(a.extra || []), sets = Object.fromEntries(Object.entries(BODY).map(([k, l]) => [k, l.filter(x => !state.prefs.sore.includes(x))]));
    dlg.innerHTML = `<h2>Where does it hurt?</h2>${chipSets(sets, 'none', [...picked])}<div class="stack"><button class="btn main" value="ok">Save</button><button class="btn plain" value="">Cancel</button></div>`;
    dlg.onclick = e => { const c = e.target.closest('.chip'), b = e.target.closest('.btn'); if (c) { const v = c.dataset.v, on = !picked.has(v); if (on) picked.add(v); else picked.delete(v); c.setAttribute('aria-pressed', on); } else if (b) dlg.close(b.value); else if (e.target === dlg) dlg.close(''); };
    dlg.onclose = () => { if (dlg.returnValue !== 'ok') return; a.feel ||= {}; for (const x of a.extra || []) if (!picked.has(x)) delete a.feel[x]; a.extra = AREAS.filter(x => picked.has(x)); refreshActive(); render(); scrollTo({ top: 0, behavior: 'instant' }); }; dlg.returnValue = ''; dlg.showModal();
  },
  remember() { state.prefs.sore = AREAS.filter(x => state.prefs.sore.includes(x) || summary.extra.includes(x)); summary.extra = []; save(); render(); toast('Saved. The app will ask before each workout.'); },
  feelopen() { state.active.feelOpen = true; render(); }, coach() { askCoach(); },
  async discard() { if (await ask('Discard this workout?', 'Everything you logged in it will be lost.', [{ label: 'Discard workout', value: 1, cls: 'red' }, { label: 'Keep going', value: null }])) { timer.stop(); state.active = null; save(); go('#/'); } },
  nudge(d) { timer.nudge(+d.d); tick(); }, skip() { timer.stop(); tick(); },
  async finish() {
    const all = state.active.entries.flatMap(e => real(e.sets)), done = all.filter(s => s.done).length, half = all.filter(s => !s.done && (s.w !== null || s.r !== null)).length;
    if (!done) { const v = await ask('No sets ticked yet', 'Tick the sets you did to save them. Warm-ups alone are not saved.', [{ label: 'Keep going', value: null, cls: 'main' }, { label: 'Throw away this workout', value: 1, cls: 'red' }]); if (v) { timer.stop(); state.active = null; save(); go('#/'); } return; }
    if (done < all.length && !await ask(`${n(all.length - done, 'set')} not ticked`, half ? `You typed numbers in ${half} of them. Only ticked sets are saved.` : 'Only ticked sets are saved.', [{ label: 'Finish workout', value: 1, cls: 'main' }, { label: 'Keep going', value: null }])) return;
    finish();
  },
  saveplan() { const r = routine(summary.rid); if (r) r.items = summary.items; else { const q = { id: uid(), name: `Routine ${state.routines.length + 1}`, items: summary.items }; state.routines.push(q); state.lastRoutineId = q.id; } summary.items = null; save(); render(); toast('Routine saved.'); },
  async delw(d) { if (await ask('Delete this workout?', 'Suggestions will go back to the one before it.', [{ label: 'Delete workout', value: 1, cls: 'red' }, { label: 'Keep it', value: null }])) { const i = state.workouts.findIndex(w => w.id === d.id); if (i >= 0) state.workouts.splice(i, 1); save(); go('#/progress'); } },
  accept() { sci.accept(); refreshActive(); render(); toast('New rules are in use.'); }, skiprules() { sci.skip(); render(); },
  async erase() { if (await ask('Erase everything?', 'Routines, workouts and settings are deleted from this device. This cannot be undone.', [{ label: 'Erase everything', value: 1, cls: 'red' }, { label: 'Keep my data', value: null }])) { try { localStorage.removeItem('nextset.v1'); } catch {} location.hash = ''; location.reload(); } },
};
function openPicker(muscle = '') { const group = groupOf(muscle); filt = { q: '', group, muscle: GROUPS[group]?.length > 1 ? muscle : '', gear: '' }; shown = 40; net = null; allYours = false; scrolls['#/exercises'] = 0; go('#/exercises'); }
function refreshActive() { state.active?.entries.forEach(e => { if (!e.sets.some(s => s.done)) e.sug = suggestion({ ...e, sets: real(e.sets).length || 1 }); }); save(); }

document.addEventListener('click', e => { timer.touch(); $('#toast').classList.remove('on'); const b = e.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act]?.(b.dataset, b); });
document.addEventListener('focusin', e => { if (e.target.matches?.('input.sq, .fs input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('input.sq[data-e]')) return; e.preventDefault(); const all = [...e.target.closest('.set').querySelectorAll('[data-s]')], nx = all[all.indexOf(e.target) + 1]; if (nx?.matches('input')) nx.focus(); else if (nx?.getAttribute('aria-pressed') === 'false') nx.click(); else e.target.blur(); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'q') { filt.q = t.value; shown = 40; net = null; relist(); return; }
  if (d.note !== undefined) { state.active.entries[+d.note].note = t.value; save(); return; }
  if (d.rname) { const r = routine(d.rname); if (r) { r.name = t.value.trim() || 'Routine'; save(); } return; }
  if (d.e !== undefined) { const v = number(t.value), s = state.active.entries[+d.e].sets[+d.s]; s[d.k] = v === null ? null : d.k === 'w' ? Math.min(v, 2000) : Math.min(Math.round(v), d.k === 'rir' ? 10 : 7200); if (s.done && (s.w === null || !s.r)) { s.done = false; t.closest('.set').querySelector('.tick').setAttribute('aria-pressed', 'false'); t.closest('.set').classList.remove('ok'); } save(); ghosts(+d.e); drawRest(); }
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset, v = number(t.value);
  if (d.item !== undefined) {
    const it = curRoutine().items[+d.item], lim = { sets: [1, 12], repMin: [1, 7200], repMax: [1, 7200], rest: [0, 900], step: [0.25, 100], warm: [0, 4] }[d.k];
    if (d.k === 'warm' && v === null) { delete it.warm; save(); }
    if (v !== null) { it[d.k] = Math.min(lim[1], Math.max(lim[0], d.k === 'step' ? v : Math.round(v))); if (d.k === 'repMin') it.repMax = Math.max(it.repMax, it.repMin); if (d.k === 'repMax') it.repMin = Math.min(it.repMin, it.repMax); save(); }
    const mp = $('#rmap'); if (mp) mp.outerHTML = routineMap(curRoutine().items, curRoutine().id);
    const li = t.closest('li'); li.querySelectorAll('[data-k]').forEach(x => { if (x.dataset.k === 'warm') x.value = it.warm ?? ''; else if (x.dataset.k !== 'step') x.value = it[x.dataset.k] || 0; else if (x === t) x.value = fmt(it.step || stepFor(look(it.exId) || GONE, it, state.prefs)); });
  }
  if (d.log !== undefined) { const w = state.workouts.find(x => x.id === location.hash.split('/')[2]), s = w?.entries[+d.log].sets[+d.s]; if (s) { if (v !== null && (d.k === 'w' || v >= 1)) s[d.k] = d.k === 'w' ? Math.min(v, 2000) : Math.min(7200, Math.round(v)); t.value = fmt(s[d.k]); save(); toast('Corrected.'); } }
  if (d.stepk) { if (v) state.prefs.steps[d.stepk] = Math.min(50, Math.max(0.25, v)); t.value = fmt(state.prefs.steps[d.stepk]); save(); }
  if (d.bar !== undefined) { if (v !== null) state.prefs.bar = Math.min(50, v); t.value = fmt(state.prefs.bar); save(); }
  if (d.pref) { let on = t.checked; if (d.pref === 'notify' && on) { const p = globalThis.Notification ? await Notification.requestPermission() : 'denied'; if (p !== 'granted') { on = t.checked = false; toast('Notifications are blocked. Allow them for this site in Chrome settings.'); } } state.prefs[d.pref] = on; save(); paint(); }
  if (t.id === 'imr') inc.routines = t.checked;
  if (t.id === 'csv' && t.files[0]) { const f = t.files[0]; t.value = ''; await openExport(() => f.text()); go('#/import'); }
  if (t.id === 'imp' && t.files[0]) { const f = t.files[0]; t.value = ''; try { const text = await f.text(); if (!await ask('Replace what is on this device?', 'The backup replaces your routines, workouts and settings.' + (state.active ? ' Your workout in progress will be lost, so finish it first if you want to keep it.' : ''), [{ label: 'Import backup', value: 1, cls: 'main' }, { label: 'Cancel', value: null }])) return; importText(text); timer.stop(); go('#/'); toast('Backup imported.'); } catch (err) { toast(err.message); } }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { timer.resume(); timer.awake(location.hash === '#/workout' && !!state.active); tick(); } });
addEventListener('hashchange', render);
addEventListener('storage', e => { if (e.key === 'nextset.v1') { load(); render(); } });
setInterval(tick, 250);
setInterval(() => { const im = document.querySelectorAll('.demo img'); if (im.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) im.forEach(i => i.classList.toggle('on')); }, 1300);

load();
Promise.allSettled([cat.loadCatalog(), sci.loadRules()]).then(async ([c]) => { if (c.status === 'rejected') { app.innerHTML = '<p class="boot">The exercise list did not load. Check your connection and open the app again.</p>'; return; } await takeShared(); render(); timer.resume(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
