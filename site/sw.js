/* Keeps the app working offline.
   The saved copy opens at once, with or without signal. Each launch also checks the site; a newer page is saved for
   next time and the open app is told. Nothing here needs a version number: the page's own text is compared. */
const C = 'lift-log-1';
const FILES = ['./', 'manifest.webmanifest', 'fonts/archivo.woff2', 'plate-192.png', 'plate-512.png', 'plate-mask.png', 'badge.png'];
const HOME = new URL('./', location).href;
// gym wifi likes to answer with its own login page: only ever keep a page that is whole and ours
const ours = t => t.includes('id="app"') && t.trimEnd().endsWith('</html>');

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // the first version of this app kept its own offline copy at this address; clear it and show this app instead
  const keys = await caches.keys(), first = keys.filter(k => k.startsWith('workbox-') && k.includes(HOME));
  await Promise.all([...first, ...keys.filter(k => k.startsWith('lift-log-') && k !== C)].map(k => caches.delete(k)));
  await self.clients.claim();
  if (first.length) for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(HOME).catch(() => {});
})()));

// true when a newer page was saved
const renew = async () => {
  const r = await fetch('./', { cache: 'no-cache' });
  if (!r.ok || r.redirected) return false;
  const c = await caches.open(C), t = await r.clone().text(), old = await c.match('./');
  if (!ours(t) || (old && await old.text() === t)) return false;
  await Promise.all(FILES.slice(1).map(async f => { const q = await fetch(f, { cache: 'no-cache' }); if (q.ok) await c.put(f, q); }));
  await c.put('./', r);
  return true;
};
// the page says hello once it can listen, and hears back if the check it set off found something
let check = Promise.resolve(false);
self.addEventListener('message', e => { if (e.data === 'hello') e.waitUntil(check.then(n => n && e.source.postMessage('new'))); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(HOME)) return;
  if (e.request.mode === 'navigate') {
    if (u.origin + u.pathname !== HOME && u.origin + u.pathname !== HOME + 'index.html') return;
    e.respondWith(caches.open(C).then(c => c.match('./')).then(r => r || fetch(e.request)));
    e.waitUntil(check = renew().catch(() => false));
  } else e.respondWith(caches.open(C).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(a => a[0] ? a[0].focus() : self.clients.openWindow(HOME)));
});
