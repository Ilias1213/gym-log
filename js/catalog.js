// The exercise list: 1,865 bundled exercises, plus wger.de when you search online.
import { state, exercise, safeUrl } from './store.js';
let list = [], byId = new Map();
const COMMON = new Set('Barbell_Bench_Press_-_Medium_Grip Barbell_Incline_Bench_Press_-_Medium_Grip Dumbbell_Bench_Press Incline_Dumbbell_Press Dumbbell_Flyes Butterfly Cable_Crossover Pushups Leverage_Chest_Press Machine_Bench_Press Smith_Machine_Incline_Bench_Press Dips_-_Chest_Version Dips_-_Triceps_Version Pullups Chin-Up Wide-Grip_Lat_Pulldown Close-Grip_Front_Lat_Pulldown V-Bar_Pulldown Straight-Arm_Pulldown Seated_Cable_Rows Bent_Over_Barbell_Row One-Arm_Dumbbell_Row T-Bar_Row_with_Handle Dumbbell_Incline_Row Face_Pull Reverse_Machine_Flyes Standing_Military_Press Seated_Dumbbell_Press Dumbbell_Shoulder_Press Machine_Shoulder_Military_Press Arnold_Dumbbell_Press Side_Lateral_Raise Cable_Seated_Lateral_Raise Front_Dumbbell_Raise Barbell_Curl EZ-Bar_Curl Dumbbell_Bicep_Curl Incline_Dumbbell_Curl Hammer_Curls Cable_Hammer_Curls_-_Rope_Attachment Preacher_Curl Machine_Preacher_Curls Concentration_Curls Standing_Biceps_Cable_Curl Triceps_Pushdown Triceps_Pushdown_-_Rope_Attachment Cable_Rope_Overhead_Triceps_Extension EZ-Bar_Skullcrusher Close-Grip_Barbell_Bench_Press Barbell_Squat Hack_Squat Leg_Press Leg_Extensions Lying_Leg_Curls Seated_Leg_Curl Romanian_Deadlift Barbell_Deadlift Barbell_Hip_Thrust Dumbbell_Lunges Split_Squat_with_Dumbbells Standing_Calf_Raises Seated_Calf_Raise Thigh_Abductor Thigh_Adductor Cable_Crunch Hanging_Leg_Raise Crunches Plank Ab_Crunch_Machine Barbell_Shrug Dumbbell_Shrug Hyperextensions_Back_Extensions Palms-Up_Barbell_Wrist_Curl_Over_A_Bench ed-0009 ed-0017 ed-0178 ed-0192 ed-0196 ed-1760 ed-1459 ed-0410 ed-0489 ed-0579 ed-0582 ed-0584 ed-1350'.split(' '));
const SHORT = { 'Barbell_Bench_Press_-_Medium_Grip': 'Barbell Bench Press', 'Barbell_Incline_Bench_Press_-_Medium_Grip': 'Incline Barbell Bench Press', Butterfly: 'Pec Deck (Butterfly)', 'Dips_-_Chest_Version': 'Chest Dips', 'Dips_-_Triceps_Version': 'Triceps Dips', Pullups: 'Pull-Ups', Pushups: 'Push-Ups', 'Triceps_Pushdown_-_Rope_Attachment': 'Rope Triceps Pushdown', 'Cable_Hammer_Curls_-_Rope_Attachment': 'Rope Hammer Curl', Cable_Rope_Overhead_Triceps_Extension: 'Overhead Rope Triceps Extension', Side_Lateral_Raise: 'Dumbbell Lateral Raise', Reverse_Machine_Flyes: 'Reverse Pec Deck', Standing_Biceps_Cable_Curl: 'Cable Biceps Curl', Hyperextensions_Back_Extensions: 'Back Extension', 'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench': 'Barbell Wrist Curl', Machine_Shoulder_Military_Press: 'Machine Shoulder Press', 'Close-Grip_Barbell_Bench_Press': 'Close-Grip Bench Press', 'ed-0410': 'Dumbbell Bulgarian Split Squat' };
export const MUSCLES = ['chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'traps', 'lower back', 'abductors', 'adductors', 'neck'];
export const GEAR = ['barbell', 'dumbbell', 'machine', 'cable', 'body only', 'e-z curl bar', 'kettlebells', 'bands', 'exercise ball', 'medicine ball', 'foam roll', 'other'];
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
const ALIAS = [[/\brdl\b/g, 'romanian deadlift'], [/\bohp\b/g, 'military press'], [/\bdb\b/g, 'dumbbell'], [/\bbb\b/g, 'barbell'], [/\bez\b/g, 'e z'], [/\babs?\b/g, 'abdominals'], [/\bquads?\b/g, 'quadriceps'], [/\blat raise/g, 'lateral raise'], [/\bpull ?ups?\b/g, 'pullup'], [/\bpush ?ups?\b/g, 'pushup'], [/\bchin ?ups?\b/g, 'chin up']];
const norm = s => ALIAS.reduce((t, [a, b]) => t.replace(a, b), plain(s)).split(/\s+/).filter(Boolean).map(w => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w));

export async function loadCatalog() {
  const res = await fetch('data/exercises.json'); if (!res.ok) throw new Error('exercise list missing');
  list = (await res.json()).map(x => ({ ...x, common: COMMON.has(x.id) })); byId = new Map(list.map(x => [x.id, x]));
  for (const x of list) { const old = x.name; x.name = SHORT[x.id] || old; x.words = norm(`${old} ${x.name} ${(x.alt || []).join(' ')} ${x.eq} ${x.prim.join(' ')}`).join(' '); }
}
export const everything = () => [...list, ...Object.values(state.custom).filter(x => !x.hidden)];
export const find = id => byId.get(id) || (Object.hasOwn(state.custom, id) ? state.custom[id] : null);
export function search({ q = '', muscle = '', gear = '' }) {
  const words = norm(q), all = [...Object.values(state.custom).filter(x => !x.hidden), ...list];
  return all.filter(x => (!muscle || x.prim.includes(muscle)) && (!gear || x.eq === gear))
    .map(x => { const hay = ' ' + norm(state.names[x.id] || '').join(' ') + ' ' + (x.words || norm(`${x.name} ${x.eq} ${x.prim.join(' ')}`).join(' ')); return [x, words.every(w => hay.includes(' ' + w)) ? 0 : 1]; })
    .filter(p => !p[1]).map(p => p[0])
    .sort((a, b) => 1.5 * (named(b, words) - named(a, words)) + rank(b) - rank(a) || a.name.length * !!q - b.name.length * !!q || a.name.localeCompare(b.name));
}
// words that are in the visible name beat words that only match a nickname
const named = (x, words) => { if (!words.length) return 0; const own = ' ' + norm(`${state.names[x.id] || ''} ${x.name} ${x.eq} ${x.prim.join(' ')}`).join(' '); return words.every(w => own.includes(' ' + w)) ? 1 : 0; };
const rank = x => (x.common ? 2 : 0) + (x.cat === 'stretching' ? -1 : 0) + (x.id.startsWith('ed-') ? -0.5 : 0) + (x.id.startsWith('my-') ? 3 : 0);

const WM = { 1: 'biceps', 2: 'shoulders', 3: 'chest', 4: 'chest', 5: 'triceps', 6: 'abdominals', 7: 'calves', 8: 'glutes', 9: 'traps', 10: 'quadriceps', 11: 'hamstrings', 12: 'lats', 13: 'biceps', 14: 'abdominals', 15: 'calves' };
const WE = { 1: 'barbell', 2: 'e-z curl bar', 3: 'dumbbell', 7: 'body only', 10: 'kettlebells', 5: 'exercise ball', 11: 'bands' };
const textOf = html => (new DOMParser().parseFromString(String(html || '').replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, '$&\n'), 'text/html').body.textContent || '').trim();
export async function searchOnline(q) {
  const u = new URL('https://wger.de/api/v2/exerciseinfo/');
  u.search = new URLSearchParams({ format: 'json', limit: '30', language__code: 'en', name__search: q.slice(0, 60) });
  const res = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('wger ' + res.status);
  return ((await res.json()).results || []).map(r => {
    const t = (r.translations || []).find(x => x.language === 2); if (!t) return null;
    const mus = a => [...new Set((a || []).map(m => WM[m.id]).filter(Boolean))], prim = mus(r.muscles);
    return exercise({ id: 'wger-' + r.id, name: t.name, eq: WE[r.equipment?.[0]?.id] || 'other', mech: prim.length + mus(r.muscles_secondary).length > 1 ? 'compound' : 'isolation', cat: r.category?.id === 15 ? 'cardio' : 'strength', prim, sec: mus(r.muscles_secondary).filter(m => !prim.includes(m)), steps: textOf(t.description).split(/\n+/).map(s => s.trim()).filter(Boolean), pics: (r.images || []).map(i => safeUrl(i.image)), video: safeUrl(r.videos?.[0]?.video), credit: `wger.de, ${r.license_author || 'contributors'}, ${r.license?.short_name || 'CC-BY-SA'}` });
  }).filter(Boolean);
}
export const videoSearch = ex => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name + ' proper form');
