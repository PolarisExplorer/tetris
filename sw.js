// Rad bez interneta: prvo mreža (da nova verzija odmah stigne), pa sačuvana kopija.
const NAME = 'blokovi-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Lilita+One&family=Rubik:wght@400;500;700&display=swap';
async function fonts(c) {
  const res = await fetch(FONTS), css = await res.clone().text();
  await c.put(FONTS, res);
  await c.addAll([...new Set(css.match(/https:\/\/fonts\.gstatic\.com[^)"']+/g))]);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  await c.addAll(FILES);
  // spori fontovi ne smeju da zaustave instalaciju
  await Promise.race([fonts(c).catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('blokovi-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
const kept = r => caches.open(NAME).then(c => c.match(r, { ignoreVary: true, ignoreSearch: r.mode === 'navigate' }));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(kept(r).then(k => k || fetch(r)));
  } else if (u.origin === location.origin) {
    e.respondWith((async () => {
      try {
        const res = await fetch(r.url, { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
        if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(r, copy))); }
        return res;
      } catch (err) {
        return await kept(r) || (r.mode === 'navigate' && await kept(new Request('./'))) || Response.error();
      }
    })());
  }
});
