/* Kinor service worker: offline app shell, catalogue and songs you've opened.
 * Personal data (library, account) is never cached. */
const VERSION = 'kinor-v3';
// Paths are relative to the worker, so the same file works at / (server) and under a sub-path such as /kinor/ (website).
const BASE = new URL('./', self.location).pathname;
const SHELL = ['./', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const cacheable = (url) => url.pathname === '/api/catalog' || url.pathname.startsWith('/api/songs/') || url.pathname.startsWith('/api/artists/');

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(fallbackUrl ?? req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(fallbackUrl ?? req);
    if (hit) return hit;
    throw new Error('offline');
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, BASE));
  } else if (url.pathname.startsWith(BASE + 'assets/') || url.pathname.startsWith(BASE + 'icon')) {
    e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(req)) ?? fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; })));
  } else if (url.pathname.startsWith('/api/')) {
    // Songs viewed for a signed-in user may include their private songs; only public data is cached.
    if (cacheable(url)) e.respondWith(networkFirst(req));
  }
});

self.addEventListener('message', (e) => {
  if (e.data === 'clear-cache') caches.delete(VERSION);
});
