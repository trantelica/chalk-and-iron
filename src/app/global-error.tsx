'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import '@/styles/tokens.generated.css';
import '@/styles/globals.css';

// The last resort: shown when the page frame itself (the root layout) fails.
// It replaces the whole page, so it carries its own html and body. The page frame
// itself failed, so Try again reloads the whole page.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="en" data-skin="chalk" data-bg="flat">
      <body>
        <main className="page" role="alert">
          <h1>Chalk and Iron</h1>
          <div className="error">This page didn&apos;t load. Check your connection, then try again.</div>
          <button type="button" className="btn primary" onClick={() => { reset(); window.location.reload(); }}>Try again</button>
          <Link className="btn link-btn" href="/">Home</Link>
        </main>
      </body>
    </html>
  );
}
