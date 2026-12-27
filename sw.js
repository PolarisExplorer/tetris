// Rad bez interneta: prvo mreža (da nova verzija odmah stigne), pa sačuvana kopija.
const NAME = 'blokovi-2';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Lilita+One&family=Paytone+One&family=Rubik:wght@400;500;700&display=swap';
async function fonts(c) {
  const res = await fetch(FONTS), css = await res.clone().text();
  await c.put(FONTS, res);
  await c.addAll([...new Set(css.match(/https:\/\/fonts\.gstatic\.com[^)"']+/g))]);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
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
    e.respondWith(kept(r).then(k => k || fetch(r).then(x => {
      if (x.ok) { const c = x.clone(); e.waitUntil(caches.open(NAME).then(q => q.put(r, c))); }
      return x;
    })));
  } else if (u.origin === location.origin) {
    e.respondWith((async () => {
      const old = async () => await kept(r) || (r.mode === 'navigate' && await kept(new Request('./')));
      try {
        // telo se cita do kraja pre odgovora: spora veza ne sme da da pola stranice
        const net = await fetch(r.url, { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
        const res = new Response(await net.arrayBuffer(), { status: net.status, statusText: net.statusText, headers: net.headers });
        if (!net.ok) return await old() || res;
        const copy = res.clone();
        e.waitUntil(caches.open(NAME).then(c => c.put(r, copy)));
        return res;
      } catch { return await old() || Response.error(); }
    })());
  }
});
