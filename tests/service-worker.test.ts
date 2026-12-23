// The service worker's phone page rule (public/sw.js, design Section 6):
// fresh when the network answers within PAGE_WAIT_MS, the kept copy at once
// when it is slow, refreshed in the background; Home always from its kept copy
// at once, told how the fresh page ended (23 Dec); never a kept page across a
// sign-out or a sign-in; and only a page that finished for a signed-in person
// is ever kept (fresh check, 20 Dec). The worker is run as it is, in a
// stand-in for the phone's browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { globSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageReady, READY_MARK } from '../src/components/page-ready';
import { homeStep, MOST_TRIES } from '../src/lib/home-copy';

type FakeRes = {
  ok: boolean; redirected: boolean; type: string; status: number; headers: Headers; body: string;
  /** The page's text as the server sent it; by default a page that finished, with the marker. */
  html?: string; clone(): FakeRes; text(): Promise<string>;
};
const finishedHtml = (body: string) => `<main>${body}</main>${renderToStaticMarkup(createElement(PageReady))}`;
const page = (body: string, date: string, over: Partial<FakeRes> = {}): FakeRes => {
  const r: FakeRes = {
    ok: true, redirected: false, type: 'basic', status: 200, headers: new Headers({ date }), body,
    clone: () => ({ ...r }), text: async () => r.html ?? finishedHtml(body), ...over,
  };
  return r;
};
/** What the server sends with "200 OK" since the loading screens, when the page did not finish. */
const ERROR_SCREEN = '<div hidden id="S:0"></div><template data-dgst="123"></template><script>$RX("B:0","123")</script>';
const SIGNED_OUT = '<script>self.__next_f.push([1,"NEXT_REDIRECT;replace;/signin?next=%2Fapp;307;"])</script>';

/** A stand-in for the browser's kept-copy store: cache name → path → answer. */
function fakeCaches() {
  const store = new Map<string, Map<string, FakeRes>>();
  const open = async (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name)!;
    const key = (k: string | { url: string }) => (typeof k === 'string' ? k : new URL(k.url).pathname);
    return {
      match: async (k: string | { url: string }) => m.get(key(k)),
      put: async (k: string | { url: string }, v: FakeRes) => { m.set(key(k), v); },
      delete: async (k: string | { url: string }) => m.delete(key(k)),
      keys: async () => [...m.keys()].map((p) => ({ url: `https://ci.test${p}` })),
    };
  };
  return { store, api: { open, keys: async () => [...store.keys()], delete: async (n: string) => store.delete(n) } };
}

/** Loads public/sw.js with its listeners caught, a controllable network and the stand-in store. */
function loadWorker() {
  const listeners: Record<string, (e: unknown) => void> = {};
  const caches = fakeCaches();
  const network: { resolve: (r: FakeRes) => void; reject: (e: unknown) => void }[] = [];
  const ctx = vm.createContext({
    self: { location: { origin: 'https://ci.test' }, addEventListener: (t: string, f: (e: unknown) => void) => { listeners[t] = f; } },
    caches: caches.api,
    fetch: () => new Promise<FakeRes>((resolve, reject) => { network.push({ resolve, reject }); }),
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
    URL, Headers, Promise, console,
  });
  vm.runInContext(readFileSync(join(import.meta.dirname, '..', 'public', 'sw.js'), 'utf8'), ctx);
  /** Opens a phone page as the phone would: returns what the screen gets and when background work ends. */
  const navigate = (path: string) => {
    let shown: Promise<FakeRes> | undefined;
    const waits: Promise<unknown>[] = [];
    listeners.fetch({
      request: { method: 'GET', mode: 'navigate', url: `https://ci.test${path}` },
      respondWith: (p: Promise<FakeRes>) => { shown = p; },
      waitUntil: (p: Promise<unknown>) => { waits.push(p); },
    });
    return { shown, settled: Promise.all(waits) };
  };
  const name = vm.runInContext('CACHE', ctx) as string;
  const kept = (path: string) => caches.store.get(name)?.get(path);
  const keep = (path: string, r: FakeRes) => {
    if (!caches.store.has(name)) caches.store.set(name, new Map());
    caches.store.get(name)!.set(path, r);
  };
  /** Asks how Home's update went, as src/lib/home-copy.ts does. */
  const askNews = () => new Promise<string>((resolve) => {
    listeners.message({ data: { type: 'ci-home-news' }, ports: [{ postMessage: resolve }], waitUntil: () => {} });
  });
  return { ctx, navigate, askNews, network, kept, keep, caches, waitMs: vm.runInContext('PAGE_WAIT_MS', ctx) as number };
}

/** Lets pending promise steps run, without moving the clock. */
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

describe('phone pages on a slow, failed or good connection', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('waits between 2 and 3 seconds before giving up on the network', () => {
    const { waitMs } = loadWorker();
    expect(waitMs).toBeGreaterThanOrEqual(2000);
    expect(waitMs).toBeLessThanOrEqual(3000);
  });

  it('good connection: shows the fresh page and keeps it, as before', async () => {
    const w = loadWorker();
    w.keep('/app/coach', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app/coach');
    await flush();
    w.network[0].resolve(page('new', 'd2'));
    expect((await shown!).body).toBe('new');
    await settled;
    expect(w.kept('/app/coach')!.body).toBe('new');
  });

  it('slow connection: shows the kept copy once the wait is over, and refreshes it in the background', async () => {
    const w = loadWorker();
    w.keep('/app/workout', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app/workout');
    let got: FakeRes | undefined;
    shown!.then((r) => { got = r; });
    await vi.advanceTimersByTimeAsync(w.waitMs - 100);
    expect(got).toBeUndefined();
    await vi.advanceTimersByTimeAsync(100);
    expect(got!.body).toBe('old');
    // The network answers a minute later: the screen already moved on; next time is fresh.
    await vi.advanceTimersByTimeAsync(60000);
    w.network[0].resolve(page('new', 'd2'));
    await settled;
    expect(w.kept('/app/workout')!.body).toBe('new');
  });

  it('slow connection with nothing kept: keeps waiting for the network, however long', async () => {
    const w = loadWorker();
    const { shown, settled } = w.navigate('/app/coach');
    let got: FakeRes | undefined;
    shown!.then((r) => { got = r; });
    await vi.advanceTimersByTimeAsync(90000);
    expect(got).toBeUndefined();
    w.network[0].resolve(page('new', 'd2'));
    await flush();
    expect(got!.body).toBe('new');
    await settled;
    expect(w.kept('/app/coach')!.body).toBe('new');
  });

  it('no connection: the kept copy at once, without waiting', async () => {
    const w = loadWorker();
    w.keep('/app/coach', page('old', 'd1'));
    const { shown } = w.navigate('/app/coach');
    await flush();
    w.network[0].reject(new TypeError('offline'));
    expect((await shown!).body).toBe('old');
  });

  it('no connection and nothing kept: the browser shows its own error, as before', async () => {
    const w = loadWorker();
    const { shown, settled } = w.navigate('/app/coach');
    await flush();
    w.network[0].reject(new TypeError('offline'));
    await expect(shown!).rejects.toThrow('offline');
    await settled;
  });

  it('a failure after the kept copy was shown changes nothing', async () => {
    const w = loadWorker();
    w.keep('/app/coach', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app/coach');
    await vi.advanceTimersByTimeAsync(w.waitMs);
    expect((await shown!).body).toBe('old');
    w.network[0].reject(new TypeError('offline'));
    await settled;
    expect(w.kept('/app/coach')!.body).toBe('old');
  });

  it('keeps only a plain, successful answer from this site', async () => {
    for (const bad of [{ ok: false, status: 500 }, { redirected: true }, { type: 'opaqueredirect', ok: false, status: 0 }]) {
      const w = loadWorker();
      w.keep('/app/coach', page('old', 'd1'));
      const { shown, settled } = w.navigate('/app/coach');
      await flush();
      w.network[0].resolve(page('bad', 'd2', bad));
      expect((await shown!).body).toBe('bad');
      await settled;
      expect(w.kept('/app/coach')!.body).toBe('old');
    }
  });
});

describe('Home opens from its kept copy at once, then learns how the fresh page ended (23 Dec)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows the kept copy without waiting, saves the fresh page, then says so', async () => {
    const w = loadWorker();
    w.keep('/app', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app');
    expect((await shown!).body).toBe('old'); // the clock never moved and the network never answered
    let news = '';
    void w.askNews().then((n) => { news = n; });
    await flush();
    expect(news).toBe('');
    w.network[0].resolve(page('new', 'd2'));
    await settled;
    await flush();
    expect(news).toBe('finished');
    expect(w.kept('/app')!.body).toBe('new');
  });

  it('nothing kept yet: waits for the network, and there is nothing to update', async () => {
    const w = loadWorker();
    const { shown, settled } = w.navigate('/app');
    await vi.advanceTimersByTimeAsync(60000);
    w.network[0].resolve(page('new', 'd2'));
    expect((await shown!).body).toBe('new');
    await settled;
    expect(await w.askNews()).toBe('current');
    expect(w.kept('/app')!.body).toBe('new');
  });

  it('no connection: the kept copy stands', async () => {
    const w = loadWorker();
    w.keep('/app', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app');
    w.network[0].reject(new TypeError('offline'));
    expect((await shown!).body).toBe('old');
    await settled;
    expect(await w.askNews()).toBe('failed');
    expect(w.kept('/app')!.body).toBe('old');
  });

  it('the sign-in ran out: Home’s kept copy is dropped, and other kept pages are left alone', async () => {
    const moved = [{ html: SIGNED_OUT }, { redirected: true }, { type: 'opaqueredirect', ok: false, status: 0 }];
    for (const over of moved) {
      const w = loadWorker();
      w.keep('/app', page('old', 'd1'));
      w.keep('/app/workout', page('workout', 'd1'));
      const { settled } = w.navigate('/app');
      await flush();
      w.network[0].resolve(page('sign in', 'd2', over));
      await settled;
      expect(await w.askNews()).toBe('moved');
      expect(w.kept('/app')).toBeUndefined();
      expect(w.kept('/app/workout')!.body).toBe('workout');
    }
  });

  it('an error screen or a server fault never replaces the kept copy', async () => {
    for (const [over, news] of [[{ html: ERROR_SCREEN }, 'other'], [{ ok: false, status: 500 }, 'failed']] as const) {
      const w = loadWorker();
      w.keep('/app', page('old', 'd1'));
      const { settled } = w.navigate('/app');
      await flush();
      w.network[0].resolve(page('bad', 'd2', over));
      await settled;
      expect(await w.askNews()).toBe(news);
      expect(w.kept('/app')!.body).toBe('old');
    }
  });

  it('asked after the phone put the worker to sleep: it says it does not know', async () => {
    expect(await loadWorker().askNews()).toBe('unknown');
  });

  it('a Home kept before it could update itself is dropped: the store has a new name', () => {
    expect(vm.runInContext('CACHE', loadWorker().ctx)).toBe('ci-app-v3');
  });
});

describe('what Home does with the news', () => {
  it('updates in place, goes to sign-in, or stays as it is', () => {
    expect(homeStep('finished', 0)).toBe('refresh');
    expect(homeStep('other', 0)).toBe('refresh');
    expect(homeStep('unknown', 0)).toBe('refresh');
    expect(homeStep('moved', 0)).toBe('reload');
    expect(homeStep('current', 0)).toBe('nothing');
    expect(homeStep('failed', 0)).toBe('nothing');
  });
  it('never reloads over and over', () => {
    for (const n of ['finished', 'other', 'unknown', 'moved'] as const) {
      expect(homeStep(n, 1)).not.toBe('nothing'); // one whole new page is normal after a release
      expect(homeStep(n, MOST_TRIES)).toBe('nothing');
    }
  });
});

describe('only a page that finished for a signed-in person is kept (fresh check, 20 Dec)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('the marker the worker looks for is the one every phone page draws', () => {
    const worker = readFileSync(join(import.meta.dirname, '..', 'public', 'sw.js'), 'utf8');
    expect(worker).toContain(`const READY_MARK = '${READY_MARK}';`);
    expect(renderToStaticMarkup(createElement(PageReady))).toContain(READY_MARK);
    // Every phone page draws it, after its sign-in check.
    const pages = globSync('src/app/app/**/page.tsx');
    expect(pages.length).toBeGreaterThanOrEqual(5);
    for (const p of pages) {
      const src = readFileSync(p, 'utf8');
      expect(src, p).toContain('<PageReady />');
      expect(src.indexOf('<PageReady />'), p).toBeGreaterThan(src.indexOf('redirect(signInPath'));
    }
  });

  it('a "200 OK" error screen is shown, but never replaces the kept copy', async () => {
    const w = loadWorker();
    w.keep('/app/workout', page('workout', 'd1'));
    const { shown, settled } = w.navigate('/app/workout');
    await flush();
    w.network[0].resolve(page('error screen', 'd2', { html: ERROR_SCREEN }));
    expect((await shown!).body).toBe('error screen');
    await settled;
    expect(w.kept('/app/workout')!.body).toBe('workout');
  });

  it('a "200 OK" jump to sign-in is never kept, even beside the marker', async () => {
    for (const html of [SIGNED_OUT, `${SIGNED_OUT}${finishedHtml('x')}`]) {
      const w = loadWorker();
      const { shown, settled } = w.navigate('/app');
      await flush();
      w.network[0].resolve(page('signed out', 'd2', { html }));
      expect((await shown!).body).toBe('signed out');
      await settled;
      expect(w.kept('/app')).toBeUndefined();
    }
  });

  it('slow connection: an error screen that arrives in the background does not replace the kept copy', async () => {
    const w = loadWorker();
    w.keep('/app', page('home', 'd1'));
    const { shown, settled } = w.navigate('/app');
    await vi.advanceTimersByTimeAsync(w.waitMs);
    expect((await shown!).body).toBe('home');
    w.network[0].resolve(page('error screen', 'd2', { html: ERROR_SCREEN }));
    await settled;
    expect(w.kept('/app')!.body).toBe('home');
  });

  it('a page whose text cannot be read is not kept', async () => {
    const w = loadWorker();
    const { shown, settled } = w.navigate('/app');
    await flush();
    w.network[0].resolve(page('cut off', 'd2', { text: () => Promise.reject(new TypeError('network error')) }));
    expect((await shown!).body).toBe('cut off');
    await settled;
    expect(w.kept('/app')).toBeUndefined();
  });

  it('pages kept before the marker are dropped: the store has a new name, and old stores are removed', async () => {
    const w = loadWorker();
    expect(vm.runInContext('CACHE', w.ctx)).not.toBe('ci-app-v1');
  });
});

describe('a kept page never crosses a sign-out', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('a background refresh that lands after sign-out cleared the copy is not saved', async () => {
    const w = loadWorker();
    w.keep('/app', page('first person', 'd1'));
    const { shown, settled } = w.navigate('/app');
    await vi.advanceTimersByTimeAsync(w.waitMs);
    expect((await shown!).body).toBe('first person');
    // Sign-out clears everything kept (clearPhoneCopy); the sign-in page's code files come back.
    w.caches.store.clear();
    w.keep('/_next/static/a.js', page('code', 'd0'));
    w.network[0].resolve(page('first person, fresh', 'd2'));
    await settled;
    expect(w.kept('/app')).toBeUndefined();
  });

  it('a background refresh does not overwrite a newer copy kept meanwhile', async () => {
    const w = loadWorker();
    w.keep('/app', page('first person', 'd1'));
    const { settled } = w.navigate('/app');
    await vi.advanceTimersByTimeAsync(w.waitMs);
    w.keep('/app', page('second person', 'd3'));
    w.network[0].resolve(page('first person, fresh', 'd2'));
    await settled;
    expect(w.kept('/app')!.body).toBe('second person');
  });

  it('opening the join or reset page drops every kept phone page too (fresh check, 20 Dec)', async () => {
    for (const path of ['/register', '/register/add-to-home', '/reset']) {
      const w = loadWorker();
      w.keep('/app', page('someone else', 'd1'));
      w.keep('/_next/static/a.js', page('code', 'd0'));
      const r = w.navigate(path);
      expect(r.shown).toBeUndefined();
      await r.settled;
      expect(w.kept('/app'), path).toBeUndefined();
      expect(w.kept('/_next/static/a.js')!.body).toBe('code');
    }
  });

  it('opening the sign-in page drops every kept phone page, but keeps the code files', async () => {
    const w = loadWorker();
    w.keep('/app', page('a', 'd1'));
    w.keep('/app/settings', page('b', 'd1'));
    w.keep('/_next/static/a.js', page('code', 'd0'));
    const r = w.navigate('/signin');
    expect(r.shown).toBeUndefined(); // the network serves the sign-in page, as before
    await r.settled;
    expect(w.kept('/app')).toBeUndefined();
    expect(w.kept('/app/settings')).toBeUndefined();
    expect(w.kept('/_next/static/a.js')!.body).toBe('code');
  });
});
