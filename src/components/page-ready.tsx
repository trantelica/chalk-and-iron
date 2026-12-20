// The marker that lets the phone keep a page (public/sw.js, READY_MARK; fresh
// check, 20 Dec). Since the loading screens, the server answers "200 OK"
// before it knows whether a page worked, so the service worker cannot tell an
// error screen or a jump to sign-in from the real page by its answer alone.
// Each phone page draws this last, after its sign-in check: the marker is in
// the page only when the page itself finished for a signed-in person (an
// error replaces the whole page with the error screen, which has no marker).
// It shows nothing.

/** The text the service worker looks for; keep it the same as READY_MARK in public/sw.js. */
export const READY_MARK = 'data-ci-page="ready"';

export function PageReady() {
  return <span hidden data-ci-page="ready" />;
}
