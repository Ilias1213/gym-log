// Reads workout exports from Hevy, Strong and FitNotes. Everything happens on the device.
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, ''); const head = text.slice(0, (text + '\n').indexOf('\n')), sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  const keys = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}
const num = v => { if (v === undefined || v === '') return null; const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) && x >= 0 ? x : null; };
const MON = { jan: 0, fev: 1, feb: 1, mar: 2, apr: 3, avr: 3, may: 4, mai: 4, jun: 5, juin: 5, jul: 6, juil: 6, aug: 7, aou: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/** Handles "22 Dec 2024, 18:30", "Dec 22, 2024, 6:30 PM" and "2024-12-22 18:30:00". Returns ms or null. */
export function when(v) {
  const s = String(v || '').trim(); let m, y, mo, d, h = 12, mi = 0, se = 0;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:,?[T ]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) { y = +m[1]; mo = m[2] - 1; d = +m[3]; if (m[4]) { h = +m[4]; mi = +m[5]; se = +(m[6] || 0); } }
  else if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?)?/i))) { // 24/12/2026 10:00, or 12/24/2026 10:00 AM
    const us = +m[2] > 12 || (m[6] && +m[1] <= 12); y = +m[3]; d = +m[us ? 2 : 1]; mo = m[us ? 1 : 2] - 1; if (mo > 11 || d > 31) return null;
    if (m[4]) { h = +m[4] % (m[6] ? 12 : 24) + (/p/i.test(m[6] || '') ? 12 : 0); mi = +m[5]; }
  } else {
    const t = s.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').toLowerCase(), w = t.match(/[a-z]+/g)?.find(x => MON[x.slice(0, 4)] !== undefined || MON[x.slice(0, 3)] !== undefined), yr = t.match(/\b(20\d{2}|19\d{2})\b/), dd = t.match(/\b(\d{1,2})\b(?!:)/), tm = t.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/);
    if (!w || !yr || !dd) return null; mo = MON[w.slice(0, 4)] ?? MON[w.slice(0, 3)]; y = +yr[1]; d = +dd[1]; if (tm) { h = +tm[1] % (tm[3] ? 12 : 24) + (tm[3] === 'pm' ? 12 : 0); mi = +tm[2]; }
  }
  const x = new Date(y, mo, d, h, mi, se).getTime(); return Number.isFinite(x) && y > 1990 && x < Date.now() + 2 * 864e5 ? x : null;
}
const kg = (w, lb) => (w === null ? 0 : lb ? Math.round(w * 0.45359237 * 4) / 4 : w);
const span = v => { const m = String(v || '').match(/(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?/); return ((+m?.[1] || 0) * 60 + (+m?.[2] || 0)) * 6e4; };

/** Returns { source, workouts: [{ name, start, end, entries: [{ name, note, link, sets }] }], skipped } or throws a readable error. */
export function readExport(text, lbs = false) {
  if (text.length > 3e7) throw new Error('That file is too big.');
  const rows = parseCSV(text), c = rows[0] || {}, src = 'exercise_title' in c ? 'Hevy' : 'exercise_name' in c && 'set_order' in c ? 'Strong' : 'exercise' in c && 'date' in c && 'reps' in c ? 'FitNotes' : null;
  if (!src) throw new Error('This is not a workout export from Hevy, Strong or FitNotes. Choose the CSV file with your workouts, not measurements.');
  const map = new Map(); let skipped = 0;
  for (const r of rows.slice(0, 200000)) {
    const start = when(src === 'Hevy' ? r.start_time : r.date), exName = (src === 'Hevy' ? r.exercise_title : src === 'Strong' ? r.exercise_name : r.exercise || '').slice(0, 80); if (!start || !exName) { skipped++; continue; }
    const type = (src === 'Hevy' ? r.set_type : src === 'Strong' ? r.set_order : '').toLowerCase(), sec = num(src === 'Hevy' ? r.duration_seconds : src === 'Strong' ? r.seconds : null) || 0, reps = Math.round(num(r.reps) || 0);
    if (/rest timer|note/.test(type) || (!reps && !sec)) { skipped++; continue; }
    const lb = src === 'Hevy' ? 'weight_lbs' in r : src === 'Strong' ? ('weight_unit' in r ? /lb/i.test(r.weight_unit) : 'weight_lbs' in r || (!('weight_kg' in r) && lbs)) : /lb/i.test(r.weight_unit || '') || 'weight_lbs' in r;
    const w = kg(num(r.weight_kg ?? r.weight_lbs ?? r.weight ?? r.weight_kgs), lb), title = ((src === 'Hevy' ? r.title : src === 'Strong' ? r.workout_name : '') || 'Workout').slice(0, 60), key = start + '|' + title;
    if (!map.has(key)) { const end = src === 'Hevy' ? when(r.end_time) : start + span(r.duration || r.workout_duration); map.set(key, { name: title, start, end: Math.max(start, end || start) || start, entries: [] }); }
    const wo = map.get(key), ss = src === 'Hevy' && r.superset_id !== '' ? r.superset_id : null, rpe = num(r.rpe);
    let e = wo.entries.find(x => x.name === exName && x.ss === ss); if (!e) wo.entries.push((e = { name: exName, ss, note: (r.exercise_notes || r.notes || r.comment || '').slice(0, 500), unit: reps ? 'reps' : 'sec', sets: [] }));
    if ((e.unit === 'reps') !== !!reps) { skipped++; continue; }
    e.sets.push({ w, r: reps || sec, ...(rpe >= 5 && rpe <= 10 ? { rir: Math.round(10 - rpe) } : {}), ...(/^w/.test(type) ? { warm: true } : {}), ...(/^d/.test(type) ? { drop: true } : {}) });
  }
  const workouts = [...map.values()].map(w => { w.entries = w.entries.filter(e => e.sets.some(s => !s.warm)); w.entries.forEach((e, i) => { e.link = e.ss !== null && w.entries[i + 1]?.ss === e.ss; }); return w; }).filter(w => w.entries.length).sort((a, b) => a.start - b.start);
  if (!workouts.length) throw new Error(`No sets found in this ${src} file.`);
  return { source: src, workouts, skipped, unsure: src === 'Strong' && !('weight_unit' in c) && !('weight_kg' in c) && !('weight_lbs' in c) };
}

// Names other apps use for common exercises, matched to ours. Written without punctuation.
const KNOWN = `bench press barbell=Barbell_Bench_Press_-_Medium_Grip|bench press dumbbell=Dumbbell_Bench_Press|incline bench press barbell=Barbell_Incline_Bench_Press_-_Medium_Grip|incline bench press dumbbell=Incline_Dumbbell_Press|bench press smith machine=Smith_Machine_Bench_Press|incline bench press smith machine=Smith_Machine_Incline_Bench_Press|bench press close grip barbell=Close-Grip_Barbell_Bench_Press|decline bench press barbell=Decline_Barbell_Bench_Press|chest press machine=Leverage_Chest_Press|incline chest press machine=Leverage_Incline_Chest_Press|chest fly machine=Butterfly|butterfly pec deck=Butterfly|pec deck machine=Butterfly|chest fly dumbbell=Dumbbell_Flyes|cable fly crossovers=Cable_Crossover|cable crossover=Cable_Crossover|chest fly cable=Cable_Crossover|low cable fly crossovers=Low_Cable_Crossover|push up=Pushups|chest dip=Dips_-_Chest_Version|triceps dip=Dips_-_Triceps_Version|pull up=Pullups|chin up=Chin-Up|pull up weighted=Weighted_Pull_Ups|pull up assisted=ed-0017|lat pulldown cable=Wide-Grip_Lat_Pulldown|lat pulldown machine=Wide-Grip_Lat_Pulldown|lat pulldown close grip cable=Close-Grip_Front_Lat_Pulldown|straight arm lat pulldown cable=Straight-Arm_Pulldown|seated cable row v grip cable=Seated_Cable_Rows|seated cable row bar grip=Seated_Cable_Rows|seated row cable=Seated_Cable_Rows|seated row machine=ed-1350|bent over row barbell=Bent_Over_Barbell_Row|bent over row dumbbell=Bent_Over_Two-Dumbbell_Row|dumbbell row=One-Arm_Dumbbell_Row|t bar row=T-Bar_Row_with_Handle|chest supported incline row dumbbell=Dumbbell_Incline_Row|face pull=Face_Pull|face pull cable=Face_Pull|rear delt reverse fly machine=Reverse_Machine_Flyes|rear delt reverse fly dumbbell=Seated_Bent-Over_Rear_Delt_Raise|reverse fly machine=Reverse_Machine_Flyes|overhead press barbell=Standing_Military_Press|overhead press dumbbell=Dumbbell_Shoulder_Press|shoulder press dumbbell=Dumbbell_Shoulder_Press|seated overhead press dumbbell=Seated_Dumbbell_Press|shoulder press machine plates=Leverage_Shoulder_Press|seated shoulder press machine=Machine_Shoulder_Military_Press|shoulder press machine=Machine_Shoulder_Military_Press|arnold press dumbbell=Arnold_Dumbbell_Press|lateral raise dumbbell=Side_Lateral_Raise|lateral raise cable=ed-0178|lateral raise machine=ed-0584|single arm lateral raise cable=ed-0192|front raise dumbbell=Front_Dumbbell_Raise|bicep curl barbell=Barbell_Curl|bicep curl dumbbell=Dumbbell_Bicep_Curl|bicep curl cable=Standing_Biceps_Cable_Curl|bicep curl machine=Machine_Bicep_Curl|ez bar biceps curl=EZ-Bar_Curl|hammer curl dumbbell=Hammer_Curls|hammer curl cable=Cable_Hammer_Curls_-_Rope_Attachment|seated incline curl dumbbell=Incline_Dumbbell_Curl|incline curl dumbbell=Incline_Dumbbell_Curl|preacher curl barbell=Preacher_Curl|preacher curl machine=Machine_Preacher_Curls|preacher curl dumbbell=One_Arm_Dumbbell_Preacher_Curl|concentration curl=Concentration_Curls|spider curl barbell=Spider_Curl|triceps pushdown=Triceps_Pushdown|triceps pushdown cable straight bar=Triceps_Pushdown|triceps rope pushdown=Triceps_Pushdown_-_Rope_Attachment|triceps extension cable=Cable_Rope_Overhead_Triceps_Extension|overhead triceps extension cable=Cable_Rope_Overhead_Triceps_Extension|triceps extension dumbbell=Standing_Dumbbell_Triceps_Extension|triceps extension machine=Machine_Triceps_Extension|skullcrusher barbell=EZ-Bar_Skullcrusher|skullcrusher dumbbell=Lying_Dumbbell_Tricep_Extension|squat barbell=Barbell_Squat|squat smith machine=Smith_Machine_Squat|front squat=Front_Barbell_Squat|hack squat machine=Hack_Squat|goblet squat=ed-1760|bulgarian split squat=ed-0410|leg press machine=Leg_Press|leg press horizontal machine=Leg_Press|leg press=Leg_Press|leg extension machine=Leg_Extensions|lying leg curl machine=Lying_Leg_Curls|seated leg curl machine=Seated_Leg_Curl|deadlift barbell=Barbell_Deadlift|romanian deadlift barbell=Romanian_Deadlift|romanian deadlift dumbbell=ed-1459|hip thrust barbell=Barbell_Hip_Thrust|hip thrust machine=Barbell_Hip_Thrust|lunge dumbbell=Dumbbell_Lunges|walking lunge dumbbell=Dumbbell_Lunges|hip abduction machine=Thigh_Abductor|hip adduction machine=Thigh_Adductor|standing calf raise machine=Standing_Calf_Raises|seated calf raise=Seated_Calf_Raise|calf press machine=Calf_Press_On_The_Leg_Press_Machine|calf extension machine=Standing_Calf_Raises|back extension hyperextension=Hyperextensions_Back_Extensions|back extension=Hyperextensions_Back_Extensions|cable crunch=Cable_Crunch|crunch=Crunches|crunch machine=Ab_Crunch_Machine|hanging leg raise=Hanging_Leg_Raise|plank=Plank|shrug barbell=Barbell_Shrug|shrug dumbbell=Dumbbell_Shrug`;
export const ALIASES = new Map(KNOWN.split('|').map(x => x.split('=')));
const EQ = [['dumbbell', /dumbbell|\bdb\b/], ['barbell', /barbell/], ['cable', /cable|rope/], ['machine', /machine|smith|lever|plates/], ['kettlebells', /kettlebell/], ['bands', /band/], ['body only', /bodyweight|body weight/]];
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\btricep\b/g, 'triceps').replace(/\bbiceps curl\b/g, 'bicep curl');
const toks = s => new Set(flat(s).split(' ').map(w => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w)).filter(w => w && !/^(the|with|on|of|a|and|grip|medium|version)$/.test(w)));
/** Best match for a name: { id, sure }, or { id: null } when nothing is close. */
export function match(name, list) {
  const f = flat(name), known = ALIASES.get(f); if (known && list.some(x => x.id === known)) return { id: known, sure: true };
  const a = toks(name), eq = EQ.find(([, re]) => re.test(f))?.[0]; let best = null, top = 0;
  for (const x of list) {
    if (eq && x.eq !== eq && !(eq === 'barbell' && x.eq === 'e-z curl bar')) continue;
    for (const nm of [x.name, ...(x.alt || [])]) { const b = toks(`${nm} ${eq || ''}`), hit = [...a].filter(w => b.has(w)).length, sc = hit / (a.size + b.size - hit) + (x.common ? 0.04 : 0); if (sc > top) { top = sc; best = x; } }
  }
  return top >= 0.5 ? { id: best.id, sure: top >= 0.85 } : { id: null, sure: false };
}
/** Rep range for a routine, from what was really done lately. */
export function rangeFrom(reps, def) { const s = [...reps].sort((a, b) => a - b), m = s[Math.floor(s.length / 2)] || def.repMin; return m >= def.repMin && m <= def.repMax ? [def.repMin, def.repMax] : [Math.max(1, m - 2), m + 2]; }
