/* Build substitutes the release fingerprint and verified asset inventory. Classic worker, no imports. */
const RELEASE = __RELEASE__;
const FILES = __FILES__;
const ROOT = new URL(self.registration.scope);
const PREFIX = 'out-for-berries:offline:' + ROOT.pathname + ':';
const CACHE = PREFIX + RELEASE;
const INDEX = new URL('index.html', ROOT).href;
const ASSETS = new Map(FILES.map(file => [new URL(file.path, ROOT).href, file.sha256]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const entries = [...ASSETS]; let next = 0;
    // Bound downloads; never activate a partial or mixed-deployment release.
    const results = await Promise.allSettled(Array.from({length: 4}, async () => {
      while (next < entries.length) {
        const [url, expected] = entries[next++];
        const response = await fetch(new Request(url, {cache: 'no-cache', credentials: 'same-origin'}));
        if (!response.ok || response.status !== 200 || response.redirected) throw Error('Offline asset unavailable');
        const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
        const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        if (actual !== expected) throw Error('Offline asset belongs to another release');
        await cache.put(url, response);
      }
    }));
    if (results.some(result => result.status === 'rejected')) {
      await caches.delete(CACHE);
      throw Error('Offline installation incomplete; keeping the previous release');
    }
    // No skipWaiting: an update must not replace code underneath open games.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    // No clients.claim or reload: existing documents keep their current code.
    // Only asset caches owned by this scope are touched; never saves/progress.
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin) return;
  url.search = ''; url.hash = '';
  const home = request.mode === 'navigate' && (url.pathname === ROOT.pathname || url.href === INDEX);
  const asset = home ? INDEX : url.href;
  if (!ASSETS.has(asset)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Pin the HTML and all its assets together, including lazy help, workers and audio.
    // Missing/evicted cache entries fall back to normal networking, never an HTML substitute.
    return await cache.match(asset) || fetch(request);
  })());
});
