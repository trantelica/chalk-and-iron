// The ready-to-paste text an admin sends from their own email or messages.
// The app sends nothing itself (spec Section 2, Accounts).
import { COACH_SETUP_PATH, COMPUTER_SIGN_IN } from './setup-steps';

export function inviteLink(origin: string, code: string): string {
  // The secret sits after "#", so it is never sent to the server or written
  // to its logs when the link is opened.
  return `${origin.replace(/\/+$/, '')}/register#code=${code}`;
}

export function resetLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/reset#code=${code}`;
}

export function inviteText(name: string, link: string, expires: Date): string {
  const who = name.trim() ? `Hi ${name.trim()},` : 'Hi,';
  return [
    who,
    '',
    "You're invited to Chalk and Iron, a lifting tracker. Your own ChatGPT or Claude is your coach.",
    '',
    '1. iPhone, in Safari: open this link. It works once, just for you:',
    `   ${link}`,
    '2. Follow the steps on screen: a passkey with Face ID (no password, nothing emailed), then Add to Home Screen (iPhone, in Safari) and allow notifications.',
    `3. Later, on a computer, open ${coachSetupLink(link)} to set up your coach. ${COMPUTER_SIGN_IN}`,
    '',
    `The link stops working on ${formatDay(expires)}. If it expires, ask me for a new one.`,
  ].join('\n');
}

/** Coach setup on the same site as the invite link. Opened signed out, it signs in and comes back. */
function coachSetupLink(link: string): string {
  try { return new URL(link).origin + COACH_SETUP_PATH; } catch { return COACH_SETUP_PATH; }
}

export function resetText(name: string, link: string, expires: Date): string {
  return [
    `Hi ${name.trim()},`,
    '',
    'Here is a link to set up your Chalk and Iron sign-in again:',
    `   ${link}`,
    '',
    'Your old sign-in has already been switched off: your old passkey no longer works, you have been signed out everywhere, and your coach has been disconnected.',
    'Open the link on your iPhone in Safari and create a new passkey with Face ID. It works once.',
    'Then connect your coach again from the app.',
    'Your training history is not touched.',
    '',
    `The link stops working on ${formatDay(expires)}.`,
  ].join('\n');
}

function formatDay(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}
