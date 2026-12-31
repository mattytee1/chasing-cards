// Keeps a copy of Card Hunt on the phone so it opens without signal
const APP = 'cardhunt-app-v1', PICS = 'cardhunt-pics-v1';
const FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Saved copy first: card pictures and fonts never change
async function savedFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req.url, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (name === APP && (res.ok || res.type === 'opaque')) cache.put(req.url, res.clone());
  return res;
}
// Newest version first: fall back to the saved copy if the signal is missing or takes over 3 seconds
async function newestFirst(req) {
  const cache = await caches.open(APP);
  const test = req.url.includes('preview.html'); // the test copy must never replace the saved app
  const net = fetch(req).then(res => { if (res.ok && !test) cache.put('./', res.clone()); return res; });
  const slow = new Promise(done => setTimeout(done, 3000));
  const first = await Promise.race([net.catch(() => null), slow]);
  if (first && first.ok) return first;
  return (!test && await cache.match('./')) || net;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') e.respondWith(newestFirst(req));
  else if (/^(assets\.tcgdex\.net|tcgplayer-cdn\.tcgplayer\.com)$/.test(url.hostname)) e.respondWith(savedFirst(req, PICS));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.origin === location.origin) e.respondWith(savedFirst(req, APP));
});
