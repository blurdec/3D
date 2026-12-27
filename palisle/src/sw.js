/*
 * Lets the timer open without a connection. The build puts the names of its files in ASSETS (see vite.config.ts).
 * Pages come from the network whenever there is one, so nobody is stuck on an old version. Files under /assets never
 * change under the same name, so they are kept. Accounts, groups and shared cards always need the network.
 */
const ASSETS = new Set(self.__ASSETS__), CACHE = 'palisle', NOTE = 'palisle-note', PAGES = ['/play', '/privacy', '/en/privacy', '/terms', '/en/terms', '/rules', '/en/rules'];
const mine = (url) => url.origin === location.origin && ASSETS.has(url.pathname);
const good = (res) => res.ok && res.type === 'basic';
const PLAY_ENTRY = /^\/assets\/play-[\w-]+\.js$/;

async function keep(cache, path) {
  if (await cache.match(path)) return;
  const res = await fetch(path);
  if (!good(res)) throw new Error('Offline asset unavailable');
  await cache.put(path, res);
}
async function asset(request) {
  const cache = await caches.open(CACHE), had = await cache.match(request.url);
  if (had) return had;
  const res = await fetch(request);
  if (mine(new URL(request.url)) && good(res)) await cache.put(request.url, res.clone());
  return res;
}
async function page(request, path) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (path !== '/play' && good(res) && !res.redirected) await cache.put(path, res.clone());
    return res;
  } catch (e) { const had = await cache.match(path); if (had) return had; throw e; }
}

// The saved HTML still needs its previous bundle until the new page has loaded online.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE); await cache.delete('/');
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (mine(url) || (url.origin === location.origin && url.pathname.startsWith('/assets/'))) e.respondWith(asset(request));
  // The first page of the site is for people who are not here yet. Without a connection only the timer is.
  else if (request.mode === 'navigate' && url.origin === location.origin && url.pathname === '/') e.respondWith(fetch(request).catch(() => Response.redirect('/play' + url.search)));
  else if (request.mode === 'navigate' && url.origin === location.origin && PAGES.includes(url.pathname)) e.respondWith(page(request, url.pathname));
});
/** The first visit loads its files before this is awake, so the page says which ones it has. */
async function warm(paths) {
  const cache = await caches.open(CACHE), files = paths.filter((path) => ASSETS.has(path));
  await Promise.all(files.map((path) => keep(cache, path)));
  const entry = files.find((path) => PLAY_ENTRY.test(path));
  if (!entry) return;
  const html = await fetch('/play', { cache: 'no-cache' });
  // While Cloudflare rolls out, the Worker can see HTML for a different bundle.
  if (!good(html) || html.redirected || !(await html.clone().text()).includes(`src="${entry}"`)) return;
  await cache.put('/play', html);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/assets/') && !ASSETS.has(pathname)) await cache.delete(request);
  }
}
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil(warm(e.data.keep).catch(() => { /* Keep the previous offline snapshot if the new one is incomplete. */ }));
});
/** A round ended while the page was closed (worker/push.ts). The message is empty: the page left the words here (far.ts). */
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const notes = await caches.open(NOTE), had = await notes.match('/note'), note = had ? await had.json().catch(() => null) : null;
  await notes.delete('/note');
  // Something always has to show, or the browser takes the permission away.
  await self.registration.showNotification(note?.title ?? 'Palisle', { body: note?.body ?? '', lang: note?.lang ?? 'th', icon: '/icon-192.png', tag: 'round' });
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow('/play'))));
});
