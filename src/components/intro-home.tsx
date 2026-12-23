'use client';
// The tour (part 1) and the tips on Home (spec Section 5, design Section 14).
// The decision comes from the rules (src/rules/intro.ts) once, as the page
// opens, from the phone's own copy of the facts, so a card dismissed with no
// signal never comes back. When Home opened from its kept copy, the decision
// waits for the update (a few seconds at most), so it is made from today's facts. Marks go through the outbox, so every button works
// offline.

import { useEffect, useRef, useState } from 'react';
import { ComputerAddress, IntroCard, type CardButton } from '@/components/intro-card';
import { homeSettled } from '@/lib/home-copy';
import { introFactsOnPhone, markOnPhone, sendWaitingMarks } from '@/lib/intro-phone';
import { computerAddress, introNow, TIP_BUTTON_LABEL, tipFor, type IntroFacts, type TipId, type TourCard, type TourPart } from '@/rules/intro';

type Showing = { kind: 'tour'; part: TourPart; cards: readonly TourCard[] } | { kind: 'tip'; id: TipId };

/** The control each card points at (the data-intro marks on Home). */
const TOUR_TARGET: Record<string, string> = { today: 'today', start_other: 'start-other', coach_cards: 'coach-panel', settings: 'nav-settings' };
const TIP_TARGET: Partial<Record<TipId, string>> = {
  gym_setup: 'coach-panel', gym_check: 'coach-panel', own_workout: 'coach-panel', own_exercise: 'coach-panel',
  planner: 'nav-planner', coach: 'coach-panel', cardio: 'log-cardio', look: 'nav-settings',
};

export function IntroHome({ userId, facts, coachLink }: { userId: string; facts: IntroFacts | null; coachLink: string | null }) {
  const [showing, setShowing] = useState<Showing | null>(null);
  const [step, setStep] = useState(0);
  const [address, setAddress] = useState(false);
  const decided = useRef(false);

  useEffect(() => sendWaitingMarks(userId), [userId]);

  useEffect(() => {
    if (decided.current) return;
    let left = false; // Home closed, or newer facts came: that turn decides instead
    void homeSettled().then(() => {
      if (left || decided.current) return;
      decided.current = true;
      const f = introFactsOnPhone(userId, facts);
      if (!f) return;
      const r = introNow(f, { screen: 'home', shownThisVisit: false }, Date.now());
      if (r.tour) setShowing({ kind: 'tour', part: r.tour.part, cards: r.tour.cards });
      else if (r.tip) {
        markOnPhone(userId, [{ item: r.tip, event: 'shown' }]);
        setShowing({ kind: 'tip', id: r.tip });
      }
    });
    return () => { left = true; };
  }, [userId, facts]);

  if (!showing) return null;

  if (showing.kind === 'tour') {
    const card = showing.cards[step];
    const last = step === showing.cards.length - 1;
    const end = () => { markOnPhone(userId, [{ item: showing.part, event: 'done' }]); setShowing(null); };
    return (
      <IntroCard
        key={card.id} label="Tour" scrollToTarget target={TOUR_TARGET[card.id]} step={`${step + 1} of ${showing.cards.length}`} words={card.words}
        buttons={[{ label: last ? 'Done' : 'Next', main: true, onClick: last ? end : () => setStep(step + 1) }, { label: 'Skip tour', onClick: end }]}
      />
    );
  }

  const tip = tipFor(showing.id, 'home');
  const buttons: CardButton[] = [];
  if (tip.button) {
    const label = TIP_BUTTON_LABEL[tip.button];
    if (tip.button === 'log_cardio') buttons.push({ label, href: '/app/cardio' });
    else if (tip.button === 'open_settings') buttons.push({ label, href: '/app/settings' });
    else if (tip.button === 'open_my_coach') buttons.push(coachLink ? { label, external: coachLink } : { label, href: '/app/coach' });
    else if (tip.button === 'use_on_computer') buttons.push({ label, onClick: () => setAddress((a) => !a) });
  }
  buttons.push({ label: 'Got it', main: true, onClick: () => { markOnPhone(userId, [{ item: showing.id, event: 'done' }]); setShowing(null); } });
  return (
    <IntroCard key={showing.id} label="Tip" scrollToTarget target={TIP_TARGET[showing.id] ?? 'coach-panel'} words={tip.words} buttons={buttons}>
      {address && <ComputerAddress light address={computerAddress(showing.id)} />}
    </IntroCard>
  );
}
