'use client';
// Settings > Getting started (spec Section 5, Feature introduction): Show
// setup steps, Show the tour again, Use it on a computer, and Tips (every
// tip's words in one list, and the Show tips switch). Show tips saves to
// profiles.tips_on, and once saved, to the phone's own copy of the facts too;
// it stops the tips only: the tour is unaffected. Marks go
// through the outbox on the phone, so Show the tour again works offline too.

import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { ShowSetupSteps } from '@/components/setup-panel';
import { ComputerAddress } from '@/components/intro-card';
import { markOnPhone, sendWaitingMarks, tipsOnPhone } from '@/lib/intro-phone';
import { markNow, setShowTips, TOUR_AGAIN } from '@/lib/intro';
import { PLANNER_ADDRESS, TIPS } from '@/rules/intro';

export function GettingStarted({ userId, tipsOn, inPlanner }: { userId: string; tipsOn: boolean; inPlanner: boolean }) {
  const [tourMsg, setTourMsg] = useState('');
  const [tips, setTips] = useState(tipsOn);
  const [tipsMsg, setTipsMsg] = useState('');
  useEffect(() => (inPlanner ? undefined : sendWaitingMarks(userId)), [userId, inPlanner]);

  async function again() {
    if (inPlanner) {
      const err = await markNow(browserClient(), TOUR_AGAIN);
      setTourMsg(err ? 'Not saved: ' + err : 'The tour will play on your next Home visit, and again at the start of your next workout.');
    } else {
      markOnPhone(userId, TOUR_AGAIN);
      setTourMsg('The tour will play on your next Home visit, and again at the start of your next workout.');
    }
  }

  async function changeTips(on: boolean) {
    const before = tips;
    setTips(on);
    const { error, savedAt } = await setShowTips(browserClient(), userId, on);
    if (error) { setTips(before); setTipsMsg('Not saved: ' + error); return; }
    tipsOnPhone(userId, on, savedAt); // so a page kept on the phone from before does not show a tip
    setTipsMsg('');
  }

  return (
    <>
      <h2>Getting started</h2>
      <div className="pbox">
        <ShowSetupSteps />
        <div className="setting-row">
          <span className="muted">{tourMsg || 'Play the short tour again: Home on your next visit, the workout screen at your next workout.'}</span>
          <button type="button" className="btn small" onClick={() => void again()}>Show the tour again</button>
        </div>
      </div>
      <div className="pbox">
        <span className="lab">Use it on a computer</span>
        <div className="muted">The planner builds workouts and campaigns and shows your history. On a computer, open this address and sign in with your passkey.</div>
        <ComputerAddress address={PLANNER_ADDRESS} />
      </div>
      <div className="pbox">
        <span className="lab">Tips</span>
        <div className="setting-row">
          <span>Show tips</span>
          <button type="button" role="switch" aria-checked={tips} aria-label="Show tips" className={`btn small switch ${tips ? 'selected' : ''}`} onClick={() => void changeTips(!tips)}>{tips ? 'On' : 'Off'}</button>
        </div>
        {tipsMsg && <div className="error" role="alert">{tipsMsg}</div>}
        <div className="muted">A tip shows once, only when it can help and only if you haven&apos;t found the feature yet. Turning tips off stops them; the tour is not affected. Every tip, to read any time:</div>
        <ul className="tips-list">
          {TIPS.map((t) => <li key={t.id}><strong>{t.name}.</strong> {t.words}</li>)}
        </ul>
      </div>
    </>
  );
}
