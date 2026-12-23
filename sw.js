/* Offline support. The whole calculator is one HTML file, so caching the shell
   is enough to run with no signal at all. */
const V = 'rovsc-v1';
const SHELL = ['./', './index.html', './logo.webp', './manifest.webmanifest',
               './icon-192.png', './icon-512.png', './icon-maskable-512.png',
               './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    // one missing file must not stop the rest being cached
    await Promise.all(SHELL.map(u => c.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin !== location.origin) return;

  // opening the app: serve the cached page at once, refresh it in the background
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match('./index.html');
      const net = fetch(r).then(res => { if (res && res.ok) c.put('./index.html', res.clone()); return res })
                          .catch(() => null);
      return hit || (await net) || new Response('Offline', { status: 503 });
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) {
      fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()) }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(r);
      if (res && res.ok) c.put(r, res.clone());
      return res;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
