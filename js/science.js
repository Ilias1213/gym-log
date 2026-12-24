// Rules behind the suggestions, and the feed of new studies.
import { state, save } from './store.js';
import { DEFAULT_RULES } from './engine.js';
export let latest = null;
const inRange = (x, a, b, d) => (typeof x === 'number' && x >= a && x <= b ? x : d);
export function cleanRules(r) { // even a bad rules file can't produce a dangerous suggestion
  const d = DEFAULT_RULES; r = r && typeof r === 'object' ? r : {};
  const ranges = {};
  for (const g in d.ranges) { ranges[g] = {}; for (const k in d.ranges[g]) { const v = r.ranges?.[g]?.[k], b = d.ranges[g][k]; const ok = Array.isArray(v) && v.length === 3 && v.every(Number.isInteger) && v[0] >= 1 && v[0] <= v[1] && v[1] <= 30 && v[2] >= 30 && v[2] <= 600; ranges[g][k] = ok ? v : b; } }
  return { maxJump: inRange(r.maxJump, 0.02, 0.15, d.maxJump), deload: inRange(r.deload, 0.05, 0.3, d.deload), stallSessions: Math.round(inRange(r.stallSessions, 2, 8, d.stallSessions)), gapHoldDays: inRange(r.gapHoldDays, 7, 60, d.gapHoldDays), gapReduceDays: inRange(r.gapReduceDays, 14, 120, d.gapReduceDays), weeklySets: inRange(r.weeklySets, 4, 30, d.weeklySets), ranges };
}
export const rules = () => cleanRules(state.rules?.rules);
export async function loadRules() {
  const res = await fetch('data/science.json', { cache: 'no-cache' }); if (!res.ok) return;
  latest = await res.json();
  if (!state.rules) accept();
}
export const pending = () => !!(latest && state.rules && latest.version > state.rules.version && latest.version !== state.rules.skipped);
export function accept() { state.rules = { version: latest.version, rules: cleanRules(latest.rules), principles: latest.principles, updated: latest.updated }; save(); }
export function skip() { state.rules.skipped = latest.version; save(); }

const CACHE = 'nextset.studies3';
const Q = '(TITLE:("resistance training" OR "strength training" OR "resistance exercise" OR "muscle hypertrophy") OR (TITLE:hypertrophy AND TITLE:strength)) AND TITLE:(volume OR load OR loading OR failure OR frequency OR "rest interval" OR repetitions OR hypertrophy OR progression OR "range of motion" OR periodization) AND (PUB_TYPE:"meta-analysis" OR PUB_TYPE:"systematic review") NOT TITLE:(patients OR "heart failure" OR endurance OR hypertension OR cancer OR older OR elderly OR disease OR children OR adolescents OR supplementation OR protein OR cardiac OR osteoarthritis OR obesity OR toxin OR masseter OR prostatic OR nitrate OR carbohydrate OR creatine OR cardiometabolic OR "blood flow")';
export async function studies() {
  let old = null; try { old = JSON.parse(localStorage.getItem(CACHE)); } catch {}
  if (old && Date.now() - old.at < 864e5) return old;
  try {
    const u = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
    u.search = new URLSearchParams({ query: Q, format: 'json', pageSize: '40', resultType: 'lite', sort: 'P_PDATE_D desc' });
    const res = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error();
    const list = (await res.json()).resultList.result.map(r => ({ title: String(r.title || '').replace(/<[^>]*>/g, '').slice(0, 300), journal: String(r.journalTitle || '').slice(0, 80), date: String(r.firstPublicationDate || '').slice(0, 10), url: `https://europepmc.org/article/${encodeURIComponent(r.source)}/${encodeURIComponent(r.id)}` })).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
    const now = { at: Date.now(), list }; try { localStorage.setItem(CACHE, JSON.stringify(now)); } catch {}
    return now;
  } catch { return old || { list: [], failed: true }; }
}
