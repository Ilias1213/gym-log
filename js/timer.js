// Rest timer. Uses clock time, so it stays right if the phone sleeps or the app is closed.
import { state, save } from './store.js';
let ctx = null, beeps = [], wake = null, note = null;
export const left = () => (state.active?.rest ? Math.ceil((state.active.rest.end - Date.now()) / 1000) : null);
function unlock() { try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch {} }
function cancel() { beeps.forEach(o => { try { o.stop(); } catch {} }); beeps = []; clearTimeout(note); }
function plan() {
  cancel(); const r = state.active?.rest; if (!r) return;
  const wait = (r.end - Date.now()) / 1000; if (wait <= 0) return;
  if (state.prefs.sound && ctx) for (let i = 0; i < 3; i++) { // booked ahead, so it still fires in the background
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait + i * 0.28;
    o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.25); beeps.push(o);
  }
  note = setTimeout(ring, wait * 1000);
}
async function ring() {
  const r = state.active?.rest; if (!r || r.rang) return; r.rang = true; save();
  if (state.prefs.vibrate) navigator.vibrate?.([250, 120, 250]);
  if (document.hidden && state.prefs.notify && globalThis.Notification?.permission === 'granted') {
    const reg = await navigator.serviceWorker?.getRegistration();
    reg?.showNotification('Rest is over', { body: r.label, tag: 'rest', renotify: true, icon: 'icons/192.png', vibrate: [250, 120, 250] });
  }
}
export function start(sec, label) { if (!sec) return stop(); unlock(); state.active.rest = { end: Date.now() + sec * 1000, total: sec, label, rang: false }; save(); plan(); }
export function nudge(sec) { const r = state.active?.rest; if (!r) return; unlock(); r.end = Math.max(Date.now(), r.end) + sec * 1000; r.total = Math.max(r.total, left()); r.rang = false; if (left() <= 0) return stop(); save(); plan(); }
export function stop() { cancel(); if (state.active) state.active.rest = null; save(); }
export function touch() { const cold = !ctx; if (state.active?.rest && !state.active.rest.rang) { unlock(); if (cold) plan(); } } // sound needs one tap after a reload
export const resume = () => { if (state.active?.rest && !state.active.rest.rang) plan(); };
export async function awake(on) {
  try { if (on && state.prefs.awake && !wake && !document.hidden) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); } else if (!on && wake) { await wake.release(); wake = null; } } catch { wake = null; }
}
