// Where sign-in sends a person afterwards (stage 6B fix, design Section 13).
// A page that needs a signed-in person sends them to /signin?next=<its own
// path>, and sign-in returns them there. Only a path on this site is
// accepted, so a link cannot use sign-in to send someone to another website.

/** The `next` path if it stays on this site, otherwise null. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500) return null;
  // One leading "/", and not "//" (another site) nor "/\" (browsers read it as "//").
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  // No backslashes or control characters anywhere, and no loop back to sign-in.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null;
  if (raw === '/signin' || raw.startsWith('/signin?') || raw.startsWith('/signin/')) return null;
  return raw;
}

/** The sign-in address that returns to `path` afterwards. */
export function signInPath(path: string): string {
  const next = safeNext(path);
  return next ? `/signin?next=${encodeURIComponent(next)}` : '/signin';
}

/** Set by the proxy (src/proxy.ts) on every page request: the page's own path. */
export const PATH_HEADER = 'x-chalk-path';
