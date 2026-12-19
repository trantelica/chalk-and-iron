'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

// The error screen (spec Section 5, "Loading and error screens"): shown by
// each route's error.tsx when a page fails to load. It says so in plain words,
// never shows the technical error (that goes to the console), and offers Try
// again and a way Home.
export function RouteError({ error, reset, homeHref }: { error: Error & { digest?: string }; reset: () => void; homeHref: string }) {
  const router = useRouter();
  useEffect(() => { console.error(error); }, [error]);
  // A failure on the server needs the page asked for again, not just drawn again: refresh, then reset the boundary.
  const again = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <main className="page" role="alert">
      <h1>Chalk and Iron</h1>
      <div className="error">This page didn&apos;t load. Check your connection, then try again.</div>
      <button type="button" className="btn primary" onClick={again}>Try again</button>
      <Link className="btn link-btn" href={homeHref}>Home</Link>
    </main>
  );
}
