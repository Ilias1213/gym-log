// Offline support. Each release is downloaded completely, then swapped in at once.
// VERSION is a fingerprint of the app files: run `node tools/stamp.mjs` after any change.
const VERSION = '32948e5d3c43';
const APP = 'nextset-app-' + VERSION, PICS = 'nextset-art';
const SHELL = ['./', 'css/app.css', 'fonts/archivo.woff2', 'manifest.webmanifest', 'icons/192.png', 'data/exercises.json', 'data/science.json', 'js/main.js', 'js/engine.js', 'js/store.js', 'js/catalog.js', 'js/science.js', 'js/timer.js', 'js/body.js', 'js/coach.js', 'js/review.js', 'js/bodymap.js', 'js/bodyshapes.js', 'js/finder.js', 'js/superset.js', 'js/import.js'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(APP);
  await Promise.all(SHELL.map(async u => { const r = await fetch(`${u}?v=${VERSION}`, { cache: 'reload' }); if (!r.ok) throw new Error(u); await c.put(u, r); }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if ((k.startsWith('nextset-app') && k !== APP) || k === 'nextset-pics') await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // A file shared from another app (Hevy, Drive). Kept here for a moment; the page reads it, deletes it and asks before adding anything.
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname === new URL('share', self.registration.scope).pathname) return e.respondWith((async () => {
    try { const f = (await e.request.formData()).get('file'); if (f instanceof File && f.size < 3e7) await (await caches.open('nextset-share')).put('file', new Response(f)); } catch {}
    return Response.redirect(self.registration.scope + '#/shared', 303);
  })());
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    if (url.pathname.includes('/img/art/')) { const c = await caches.open(PICS), hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    const c = await caches.open(APP), key = e.request.mode === 'navigate' ? './' : url.pathname;
    if (url.pathname.endsWith('science.json')) { try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) { c.put(key, r.clone()); return r; } } catch {} }
    return (await c.match(key)) || fetch(e.request);
  })());
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./#/workout')))); });
