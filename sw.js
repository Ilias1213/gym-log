// Offline support. App files: use the saved copy, refresh it in the background.
const APP = 'nextset-app', PICS = 'nextset-pics';
const SHELL = ['./', 'css/app.css', 'fonts/archivo.woff2', 'manifest.webmanifest', 'icons/192.png', 'data/exercises.json', 'data/science.json', ...['main', 'engine', 'store', 'catalog', 'science', 'timer'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/img/ex/')) return e.respondWith(caches.open(PICS).then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const fresh = fetch(e.request.mode === 'navigate' ? './' : e.request, { cache: 'no-cache' }).then(async r => { if (r.ok) (await caches.open(APP)).put(key, r.clone()); return r; });
  if (url.pathname.endsWith('science.json')) return e.respondWith(fresh.catch(() => caches.match(key)));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(key).then(hit => hit || fresh));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./#/workout')))); });
