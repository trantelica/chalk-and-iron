'use client';
// Brings Home up to date after it opened from the copy kept on the phone
// (src/lib/home-copy.ts, public/sw.js; design Section 6). It shows nothing:
// the page changes in place where something is new, and stays put otherwise.

import { useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { homeNews, homeStep, markHomeSettled } from '@/lib/home-copy';

const TRIES = 'chalk-iron:home-tries';
const readTries = () => { try { return Number(sessionStorage.getItem(TRIES)) || 0; } catch { return 0; } };
const writeTries = (n: number) => { try { if (n) sessionStorage.setItem(TRIES, String(n)); else sessionStorage.removeItem(TRIES); } catch { /* blocked */ } };

/** This page load has been dealt with; coming back to Home later needs nothing more. */
let handled = false;

export function HomeUpdate() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const started = useRef(false);
  const updating = useRef(false);

  useEffect(() => {
    if (handled) return;
    let left = false;
    void homeNews().then((news) => {
      if (left || started.current) return;
      started.current = true;
      const tries = readTries();
      const step = homeStep(news, tries);
      if (step === 'nothing') { handled = true; writeTries(0); markHomeSettled(); return; }
      // Counted before it begins, and cleared once it finishes in place.
      writeTries(tries + 1);
      if (step === 'reload') { window.location.replace('/app'); return; }
      start(() => { router.refresh(); });
    });
    return () => { left = true; };
  }, [router]);

  useEffect(() => {
    if (pending) { updating.current = true; return; }
    if (!updating.current) return;
    handled = true;
    writeTries(0);
    markHomeSettled();
  }, [pending]);

  return null;
}
