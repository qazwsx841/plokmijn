/* UAS Logbook – service worker: keeps the app on the phone so it opens and works without signal.
   You never need to change this file. App updates come from index.html (the app checks for them). */
const CACHE = 'uas-app';
const PDFLIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
const FILES = ['manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    const c = await caches.open(CACHE);
    if (!(await c.match('index.html'))) {
      const r = await fetch('index.html', { cache: 'no-store' });
      if (r.ok) await c.put('index.html', r);
    }
    for (const f of FILES) { try { await c.add(f); } catch (x) {} }
    try { await c.add(new Request(PDFLIB, { mode: 'cors' })); } catch (x) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === self.location.origin) { e.respondWith(page()); return; }
  if (req.url === PDFLIB || (url.origin === self.location.origin && FILES.some(function (f) { return url.pathname.endsWith('/' + f); }))) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return r;
      });
    }));
  }
});

/* The app page: the copy on the phone first (works offline); the first time, from GitHub. */
async function page() {
  const c = await caches.open(CACHE);
  const hit = await c.match('index.html');
  if (hit) return hit;
  try {
    const r = await fetch('index.html', { cache: 'no-store' });
    const t = await r.clone().text();
    if (r.ok && t.indexOf('END OF PIECE 2 of 2') >= 0 && t.indexOf('</html>') >= 0) await c.put('index.html', r.clone());
    return r;
  } catch (x) {
    return new Response('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font-family:sans-serif;padding:24px;font-size:18px">No signal. Open the logbook once with signal, then it also works offline.</p>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
