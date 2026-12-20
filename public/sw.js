// Chalk and Iron service worker (design Sections 6 and 7).
// 1. Shows notifications sent by the server, such as "Rest over". Tapping one
//    opens the app where the notification points (the workout, at the
//    current exercise, which the phone keeps in its own storage).
// 2. Keeps a copy of the phone app, so it opens with no connection or a weak
//    one: a phone page is fetched fresh, but if the network has not answered
//    within PAGE_WAIT_MS and a kept copy exists, the kept copy is shown and the
//    fresh page is saved in the background for next time. With no kept copy it
//    waits for the network as long as it takes. The app's code files never
//    change once published (their names change instead), and every one a kept
//    page has used is kept too, so a kept page still finds its code.
//    Only a page that finished for a signed-in person is kept. Since the
//    loading screens, the server answers "200 OK" before it knows whether the
//    page worked, so an error screen or a jump to sign-in also arrives as 200.
//    Each phone page therefore ends with a small marker (PageReady,
//    src/components/page-ready.tsx) that is in the page only when the page
//    itself finished: it is drawn after the sign-in check, inside the part
//    the error screen replaces. A page without the marker is shown as it is,
//    but never kept.
// 3. Never shows one person's kept page to another: sign-out clears the kept
//    copy (src/lib/phone-store.ts, clearPhoneCopy); any visit to a page where
//    someone signs in (sign-in, joining from an invite, a reset link) clears
//    the kept pages, as when a sign-in ran out and the server sent the phone
//    there; and joining or a reset clears them again once signed in
//    (forgetKeptPages), before the new person reaches the app.
// The name changed when the marker came in (fresh check, 20 Dec), so pages
// kept before it, which may be error screens, are dropped on the next open.
const CACHE = 'ci-app-v2';

/** In a phone page's text only when the page finished for a signed-in person (src/components/page-ready.tsx). */
const READY_MARK = 'data-ci-page="ready"';

/** How long a phone page waits for the network before showing the kept copy. */
const PAGE_WAIT_MS = 2500;

const isPhonePage = (path) => path === '/app' || path.startsWith('/app/');

/** Only a plain, successful answer from this site is kept. */
const keepable = (res) => !!res && res.ok && !res.redirected && res.type === 'basic';

/**
 * Whether a successful answer is a page worth keeping: one that finished, so
 * carries the marker, and holds no jump elsewhere (a sign-in that ran out).
 * Reads a copy of the answer, so the answer itself can still be kept.
 */
async function finished(res) {
  try {
    const text = await res.clone().text();
    return text.includes(READY_MARK) && !text.includes('NEXT_REDIRECT');
  } catch {
    return false;
  }
}

/** Pages where someone signs in: the kept pages of whoever used the phone before are dropped. */
const isSignInPage = (path) => ['/signin', '/register', '/reset'].some((p) => path === p || path.startsWith(`${p}/`));

/** The same kept copy as before (not replaced, not cleared by a sign-out meanwhile). */
const sameCopy = (a, b) => !!a && !!b && a.headers.get('date') === b.headers.get('date');

/**
 * Decides what a phone page shows. Pure apart from what it is given, so the
 * tests can drive it (tests/service-worker.test.ts):
 * - network: the fresh page, as a promise; kept: the kept copy or undefined;
 * - wait: settles when PAGE_WAIT_MS have passed;
 * - keep(res): saves a fresh page that is being shown;
 * - keepLater(res, copy): saves a fresh page that arrived after the kept copy
 *   was shown, only if that copy is still the one saved.
 * Either is called only for a page that finished (see `finished`).
 * Returns `shown` (what the screen gets, as soon as it is known) and `settled`
 * (when the saving is over, for event.waitUntil).
 */
function pageWork({ network, kept, wait, keep, keepLater }) {
  const net = network.then((res) => ({ res }), (err) => ({ err }));
  let settle;
  const settled = new Promise((r) => { settle = r; });
  const done = (p) => { Promise.resolve(p).catch(() => {}).then(() => settle()); };
  // Saves an answer only if it is a page that finished (read in the background).
  const ifFinished = async (res, save) => { if (await finished(res)) await save(res); };
  // A fresh page being shown: saved alongside, never holding the screen back.
  const fresh = (res) => { done(keepable(res) ? ifFinished(res.clone(), keep) : null); return res; };
  const shown = (async () => {
    const first = await Promise.race([net, wait.then(() => ({ slow: true }))]);
    // The network answered in time: exactly as before the limit existed.
    if (first.res) return fresh(first.res);
    const copy = await Promise.resolve(kept).catch(() => undefined);
    if (first.err) {
      // No connection at all: the kept copy, or the browser's own error.
      done(null);
      if (copy) return copy;
      throw first.err;
    }
    if (copy) {
      // Slow: the kept copy now; the fresh page, when it comes, replaces it for next time.
      done(net.then((late) => (keepable(late.res) ? ifFinished(late.res.clone(), (r) => keepLater(r, copy)) : null)));
      return copy;
    }
    // Slow, and nothing kept: wait for the network, however long.
    const late = await net;
    if (late.err) { done(null); throw late.err; }
    return fresh(late.res);
  })();
  shown.catch(() => done(null));
  return { shown, settled };
}

async function forgetPhonePages() {
  const cache = await caches.open(CACHE);
  for (const key of await cache.keys()) {
    if (isPhonePage(new URL(key.url).pathname)) await cache.delete(key);
  }
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The app's code, styles and fonts: kept copy first.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  // Someone is signing in, joining or resetting: no kept page from whoever used the phone before.
  if (req.mode === 'navigate' && isSignInPage(url.pathname)) {
    event.waitUntil(forgetPhonePages().catch(() => {}));
    return;
  }

  // The phone app's pages: fresh when the network answers within PAGE_WAIT_MS,
  // otherwise the kept copy, refreshed in the background.
  if (req.mode === 'navigate' && isPhonePage(url.pathname)) {
    const path = url.pathname;
    const work = pageWork({
      network: fetch(req),
      kept: caches.open(CACHE).then((c) => c.match(path)),
      wait: new Promise((r) => setTimeout(r, PAGE_WAIT_MS)),
      keep: async (res) => (await caches.open(CACHE)).put(path, res),
      keepLater: async (res, copy) => {
        // Opened afresh, so a sign-out that cleared the copy meanwhile is seen.
        const cache = await caches.open(CACHE);
        if (sameCopy(await cache.match(path), copy)) await cache.put(path, res);
      },
    });
    event.respondWith(work.shown);
    event.waitUntil(work.settled);
  }
});

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Chalk and Iron', {
    body: d.body || '',
    tag: d.tag || undefined,
    data: { url: d.url || '/app' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/app';
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) {
      if ('focus' in c) { await c.focus(); if ('navigate' in c) await c.navigate(url); return; }
    }
    await self.clients.openWindow(url);
  })());
});
