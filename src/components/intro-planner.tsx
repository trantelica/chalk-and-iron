'use client';
// The tips in the planner, and the mark that the planner was opened (spec
// Section 5, design Section 14). The planner is used with a connection, so
// marks go straight to the account. If the facts could not be read, nothing
// shows.

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { IntroCard, type CardButton } from '@/components/intro-card';
import { browserClient } from '@/lib/supabase/browser';
import { markNow } from '@/lib/intro';
import { introNow, TIP_BUTTON_LABEL, tipFor, type IntroFacts, type TipId } from '@/rules/intro';

/** Where each planner tip's button goes, and the control it points at. */
const TIP_PAGE: Partial<Record<TipId, { href: string; target: string }>> = {
  gym_setup: { href: '/planner/profile', target: 'planner-menu' },
  gym_check: { href: '/planner/profile', target: 'planner-menu' },
  own_workout: { href: '/planner/library', target: 'planner-library' },
  own_exercise: { href: '/planner/library', target: 'planner-library' },
};

export function IntroPlanner({ facts }: { facts: IntroFacts | null }) {
  const path = usePathname();
  const [tip, setTip] = useState<TipId | null>(null);
  const decided = useRef(false);

  useEffect(() => {
    if (decided.current) return;
    decided.current = true;
    const sb = browserClient();
    // Opening the planner counts as using it: the planner tip on Home never shows after that.
    void markNow(sb, [{ item: 'planner', event: 'used' }]);
    if (!facts) return;
    const r = introNow(facts, { screen: 'planner', shownThisVisit: false }, Date.now());
    const page = r.tip ? TIP_PAGE[r.tip] : undefined;
    // A tip whose page the person is already on has nothing to point to: leave it for another visit.
    if (!r.tip || !page || path === page.href || path.startsWith(page.href + '/')) return;
    void markNow(sb, [{ item: r.tip, event: 'shown' }]);
    setTip(r.tip);
  }, [facts, path]);

  if (!tip) return null;
  const page = TIP_PAGE[tip]!;
  const t = tipFor(tip, 'planner');
  const buttons: CardButton[] = [];
  if (t.button) buttons.push({ label: TIP_BUTTON_LABEL[t.button], href: page.href });
  buttons.push({ label: 'Got it', main: true, onClick: () => { void markNow(browserClient(), [{ item: tip, event: 'done' }]); setTip(null); } });
  return <IntroCard key={tip} label="Tip" target={page.target} words={t.words} buttons={buttons} />;
}
