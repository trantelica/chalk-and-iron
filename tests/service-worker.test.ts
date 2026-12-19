// The service worker's phone page rule (public/sw.js, design Section 6):
// fresh when the network answers within PAGE_WAIT_MS, the kept copy at once
// when it is slow, refreshed in the background; never a kept page across a
// sign-out. The worker is run as it is, in a stand-in for the phone's browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

type FakeRes = { ok: boolean; redirected: boolean; type: string; status: number; headers: Headers; body: string; clone(): FakeRes };
const page = (body: string, date: string, over: Partial<FakeRes> = {}): FakeRes => {
  const r: FakeRes = { ok: true, redirected: false, type: 'basic', status: 200, headers: new Headers({ date }), body, clone: () => ({ ...r }), ...over };
  return r;
};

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
  const kept = (path: string) => caches.store.get('ci-app-v1')?.get(path);
  const keep = (path: string, r: FakeRes) => {
    if (!caches.store.has('ci-app-v1')) caches.store.set('ci-app-v1', new Map());
    caches.store.get('ci-app-v1')!.set(path, r);
  };
  return { ctx, navigate, network, kept, keep, caches, waitMs: vm.runInContext('PAGE_WAIT_MS', ctx) as number };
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
    w.keep('/app', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app');
    await flush();
    w.network[0].resolve(page('new', 'd2'));
    expect((await shown!).body).toBe('new');
    await settled;
    expect(w.kept('/app')!.body).toBe('new');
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
    const { shown, settled } = w.navigate('/app');
    let got: FakeRes | undefined;
    shown!.then((r) => { got = r; });
    await vi.advanceTimersByTimeAsync(90000);
    expect(got).toBeUndefined();
    w.network[0].resolve(page('new', 'd2'));
    await flush();
    expect(got!.body).toBe('new');
    await settled;
    expect(w.kept('/app')!.body).toBe('new');
  });

  it('no connection: the kept copy at once, without waiting', async () => {
    const w = loadWorker();
    w.keep('/app', page('old', 'd1'));
    const { shown } = w.navigate('/app');
    await flush();
    w.network[0].reject(new TypeError('offline'));
    expect((await shown!).body).toBe('old');
  });

  it('no connection and nothing kept: the browser shows its own error, as before', async () => {
    const w = loadWorker();
    const { shown, settled } = w.navigate('/app');
    await flush();
    w.network[0].reject(new TypeError('offline'));
    await expect(shown!).rejects.toThrow('offline');
    await settled;
  });

  it('a failure after the kept copy was shown changes nothing', async () => {
    const w = loadWorker();
    w.keep('/app', page('old', 'd1'));
    const { shown, settled } = w.navigate('/app');
    await vi.advanceTimersByTimeAsync(w.waitMs);
    expect((await shown!).body).toBe('old');
    w.network[0].reject(new TypeError('offline'));
    await settled;
    expect(w.kept('/app')!.body).toBe('old');
  });

  it('keeps only a plain, successful answer from this site', async () => {
    for (const bad of [{ ok: false, status: 500 }, { redirected: true }, { type: 'opaqueredirect', ok: false, status: 0 }]) {
      const w = loadWorker();
      w.keep('/app', page('old', 'd1'));
      const { shown, settled } = w.navigate('/app');
      await flush();
      w.network[0].resolve(page('bad', 'd2', bad));
      expect((await shown!).body).toBe('bad');
      await settled;
      expect(w.kept('/app')!.body).toBe('old');
    }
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
