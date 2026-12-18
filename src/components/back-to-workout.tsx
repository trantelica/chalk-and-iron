'use client';
import Link from 'next/link';
import { BackLink } from '@/components/back-link';
import { useEffect, useState } from 'react';
import { keyFor, readStore } from '@/lib/phone-store';
import type { Session } from '@/rules/session';

/**
 * The name of the workout this phone is running, or null. It reads the same
 * copy the workout screen resumes from, so it works with no connection.
 */
function useRunningWorkout(userId: string): string | null {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const s = readStore<Session | null>(keyFor(userId, 'session'), null);
    setName(s && s.endedAt === null ? s.name : null);
  }, [userId]);
  return name;
}

/**
 * The Coach screen's way back to a running workout (Nate, 12 Dec: the button
 * under the heading was easy to miss). A highlighted bar pinned to the bottom
 * of the screen, in view however far the cards are scrolled. It shows only
 * while this phone holds a running workout and only links back to the
 * workout screen: it starts nothing and changes nothing.
 */
export function BackToWorkout({ userId }: { userId: string }) {
  const name = useRunningWorkout(userId);
  if (name === null) return null;
  return (
    <>
      <div className="back-bar-space" aria-hidden="true" />
      <Link className="back-bar" href="/app/workout">
        <span className="back-bar-dot" aria-hidden="true" />
        <span className="back-bar-text">
          <span className="back-bar-title">Back to my workout</span>
          {name ? <span className="back-bar-name">{name}</span> : null}
        </span>
        <span className="back-bar-arrow" aria-hidden="true">›</span>
      </Link>
    </>
  );
}

/** The Coach screen's top-right buttons: ‹ Back (Home), and while a workout runs a highlighted Workout button beside it. */
export function CoachTopLinks({ userId }: { userId: string }) {
  const name = useRunningWorkout(userId);
  return (
    <div className="row">
      {name !== null ? <Link className="btn selected link-btn" href="/app/workout">‹ Workout</Link> : null}
      <BackLink />
    </div>
  );
}
