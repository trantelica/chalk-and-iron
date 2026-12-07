'use client';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { ExportButton } from '@/components/export-button';

// Planner: Account: export, deleting and cancelling deletion. Deleting offers
// the export first (design Section 7, "Deleting an account").
export default function Account() {
  const sb = browserClient();
  const [p, setP] = useState<{ email: string; delete_requested_at: string | null } | null>(null);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const load = () => sb.from('profiles').select('email, delete_requested_at').maybeSingle().then((r) => setP(r.data));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <main className="page"><h1>Account</h1><p className="muted">Loading…</p></main>;
  const purge = p.delete_requested_at ? new Date(Date.parse(p.delete_requested_at) + 14 * 86400000) : null;
  return (
    <main className="page">
      <h1>Account</h1>
      <div className="panel"><div className="muted">Email</div><div>{p.email}</div></div>
      <h2>Export</h2>
      <div className="panel">
        <div className="muted">One zip: a spreadsheet file for each kind of record, plus one complete file for moving to another tool.</div>
        <ExportButton />
      </div>
      <h2>Delete account</h2>
      {purge ? (
        <div className="panel">
          <div>Your account and all its data will be removed on {purge.toLocaleDateString()}.</div>
          <button className="btn primary" onClick={async () => { await sb.rpc('cancel_my_account_deletion'); setMsg('Deletion cancelled.'); load(); }}>Cancel deletion</button>
        </div>
      ) : (
        <div className="panel">
          <div className="muted">Everything is removed permanently after 14 days. Until then you can sign in and cancel.</div>
          {!sure ? (
            <button className="btn" onClick={() => setSure(true)}>Delete my account</button>
          ) : (
            <>
              <div>Before you delete: download your data. After the 14 days it cannot be brought back. Nightly encrypted backups keep it up to 30 more days, then it is gone for good.</div>
              <ExportButton label="Download my data first" />
              <button className="btn" onClick={async () => {
                const r = await sb.rpc('request_my_account_deletion');
                setMsg(r.error ? r.error.message : 'Deletion requested.');
                setSure(false);
                load();
              }}>Yes, delete my account after 14 days</button>
              <button className="btn" onClick={() => setSure(false)}>Keep my account</button>
            </>
          )}
        </div>
      )}
      {msg && <div className="muted">{msg}</div>}
      <a className="btn" href="/app">Back</a>
    </main>
  );
}
