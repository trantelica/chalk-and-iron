'use client';
import { useState } from 'react';
import { downloadExport } from '@/lib/export-download';

/** Downloads the person's data as one zip. The status line has a fixed height, so nothing jumps. */
export function ExportButton({ label = 'Download my data' }: { label?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const text = { idle: '', busy: 'Gathering your data…', done: 'Downloaded.', failed: 'The download did not work. Check your connection and try again.' }[state];
  return (
    <>
      <button type="button" className="btn" disabled={state === 'busy'} onClick={async () => {
        setState('busy');
        try { await downloadExport(); setState('done'); } catch { setState('failed'); }
      }}>{label}</button>
      <div className="muted" aria-live="polite" style={{ minHeight: '1.4em' }}>{text}</div>
    </>
  );
}
