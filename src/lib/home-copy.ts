// Home opens from the copy kept on the phone, at once, and then brings itself
// up to date (design Section 6). The service worker (public/sw.js) shows the
// kept copy and fetches the fresh page; this is how the page on screen learns
// how that went. The component that acts on it is src/components/home-update.tsx.

/**
 * - 'current': the screen shows the server's own answer already;
 * - 'finished': a kept copy is on screen, and a fresh page has been saved;
 * - 'moved': the sign-in ran out, and the kept copy has been dropped;
 * - 'other': the server answered with something else (an error, a deactivated account);
 * - 'failed': no answer (no connection), so the kept copy stands;
 * - 'unknown': the worker was put to sleep and no longer knows.
 */
export type HomeNews = 'current' | 'finished' | 'moved' | 'other' | 'failed' | 'unknown';

/** How often in a row Home may update by loading as a whole new page before it stops trying. */
export const MOST_TRIES = 2;

/**
 * What Home does with the news. `tries` counts updates that ended in a whole
 * new page load instead of finishing in place. One is normal just after a new
 * release; the limit is there so Home can never reload over and over.
 */
export function homeStep(news: HomeNews, tries: number): 'nothing' | 'refresh' | 'reload' {
  if (news === 'current' || news === 'failed' || tries >= MOST_TRIES) return 'nothing';
  return news === 'moved' ? 'reload' : 'refresh';
}

let asked: Promise<HomeNews> | null = null;

/** Asks the worker about this page load, once. Without a worker the page came from the server. */
export function homeNews(): Promise<HomeNews> {
  asked ??= new Promise<HomeNews>((resolve) => {
    const worker = 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
    const opened = performance.getEntriesByType('navigation')[0]?.name;
    // Home reached from another screen of the app is always fetched fresh.
    if (!worker || !opened || new URL(opened).pathname !== '/app') { resolve('current'); return; }
    const line = new MessageChannel();
    line.port1.onmessage = (e) => resolve(e.data as HomeNews);
    worker.postMessage({ type: 'ci-home-news' }, [line.port2]);
  });
  return asked;
}

/** How long the tips wait for Home's update before deciding from what is on the phone. */
const SETTLE_MS = 4000;
let settle: () => void = () => {};
const updated = new Promise<void>((r) => { settle = r; });

/** Home is as up to date as it will get. */
export function markHomeSettled() { settle(); }

/** Waits until Home is up to date, or SETTLE_MS on a slow connection. */
export function homeSettled(): Promise<void> {
  return Promise.race([updated, new Promise<void>((r) => { setTimeout(r, SETTLE_MS); })]);
}
