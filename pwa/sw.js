/*
 * Keeps a copy of the whole game on the device, so it opens at once and plays offline. `npm run build` fills in the
 * list of files and publishes this as sw.js.
 *
 * A new version is fetched while the old one is still in use, and takes over when the player asks for it on the main
 * menu, or by itself once every window of the game has been closed. It never takes over during a battle.
 */
const FILES = __FILES__;
const CACHE = 'warstory-__VERSION__';
const HOME = new URL('./', self.registration.scope).href;
const KNOWN = new Set(FILES.map((file) => new URL(file.url, HOME).href));

self.addEventListener('install', (event) => {
  // Each file is fetched afresh and must match its fingerprint, so a copy can never mix two versions. If one does not
  // match, nothing changes and the browser tries again later.
  const requests = FILES.map((file) => new Request(new URL(file.url, HOME).href, { cache: 'reload', integrity: file.integrity }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  // Other games may live on the same address, so only Warstory's own old copies go.
  const old = (name) => name.startsWith('warstory-') && name !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const { origin, pathname } = new URL(event.request.url);
  const url = origin + pathname === `${HOME}index.html` ? HOME : origin + pathname;
  if (!KNOWN.has(url)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(url, { ignoreVary: true }))
      .then((copy) => copy ?? fetch(event.request)),
  );
});
