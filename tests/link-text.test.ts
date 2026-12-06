import { describe, expect, it } from 'vitest';
import { inviteLink, inviteText, resetLink, resetText } from '@/lib/link-text';

describe('ready-to-paste invite and reset text', () => {
  const when = new Date('2026-11-24T12:00:00Z');
  it('puts the secret after # so it never reaches the server', () => {
    expect(inviteLink('https://chalk.example/', 'abc')).toBe('https://chalk.example/register#code=abc');
    expect(resetLink('https://chalk.example', 'abc')).toBe('https://chalk.example/reset#code=abc');
  });
  it('an invite covers registering, the home screen, notifications and the coach', () => {
    const t = inviteText('Sam', 'https://x/register#code=1', when);
    for (const part of ['Hi Sam', 'https://x/register#code=1', 'passkey', 'Add to Home Screen', 'notifications', 'coach', 'nothing emailed', 'November 24']) expect(t).toContain(part);
  });
  it('an invite sends the computer step to Coach setup on the same site, and a code only if one appears', () => {
    const t = inviteText('Sam', 'https://chalk.example/register#code=1', when);
    for (const part of ['on a computer', 'https://chalk.example/planner/coach-setup', 'Sign in with your passkey. If a code appears, scan it with your iPhone.']) expect(t).toContain(part);
    expect(t).not.toContain('/signin');
  });
  it('an invite says iPhone, in Safari, for the link and for Add to Home Screen', () => {
    const t = inviteText('Sam', 'https://x/register#code=1', when);
    expect(t).toContain('1. iPhone, in Safari: open this link.');
    expect(t).toContain('Add to Home Screen (iPhone, in Safari)');
  });
  it('an invite stays short', () => {
    expect(inviteText('Sam', 'https://x/register#code=1', when).split('\n').length).toBeLessThanOrEqual(11);
  });
  it('a reset says the old sign-in is already off, and history is kept', () => {
    const t = resetText('Sam', 'https://x/reset#code=1', when);
    expect(t).toContain('already been switched off');
    expect(t).toContain('signed out everywhere');
    expect(t).toContain('history is not touched');
  });
});
