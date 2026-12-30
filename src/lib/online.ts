/** Whether the phone itself says it has no connection. It can be wrong the other way, so "online" promises nothing. */
export const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** What to say when a file of the app did not arrive: "needs a connection" only when there is none. */
export const notLoaded = (what: string) => (offline()
  ? `${what} needs a connection the first time. After that it works with no signal.`
  : `${what} did not load. Try again. If that does not help, close the app and open it again.`);
