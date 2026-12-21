'use client';
// The tour (part 2) and the tips on the workout screen (spec Section 5, design
// Section 14). The screen hands over what it knows at this moment; the rules
// (src/rules/intro.ts) pick the one card to show. Once picked, a card stays
// until it is dismissed or its moment ends, so it does not flicker with the
// clocks; it is only hidden while the keypad is open, a rest counts down, or a
// sheet covers the screen. The card floats over the screen and never moves
// the layout, so the workout still fits one screen.

import { useEffect, useRef, useState } from 'react';
import { IntroCard } from '@/components/intro-card';
import { introFactsOnPhone, markOnPhone } from '@/lib/intro-phone';
import { introNow, tipFor, tipMoment, type IntroFacts, type TipId, type TourCard, type TourPart, type WorkoutMoment } from '@/rules/intro';

export type WorkoutNow = Omit<WorkoutMoment, 'screen' | 'shownThisVisit'>;
type Showing = { kind: 'tour'; part: TourPart; cards: readonly TourCard[] } | { kind: 'tip'; id: TipId };

const TOUR_TARGET: Record<string, string> = { weight_reps: 'weight-reps', dial: 'dial', workout_tab: 'workout-tab' };
const TIP_TARGET: Partial<Record<TipId, string>> = {
  set_details: 'sets', add_set: 'add-set', tray: 'workout-tab', swap: 'swap', stats: 'stats', break_superset: 'break-superset', pause: 'workout-tab',
};

export function WorkoutIntro({ userId, facts, now, used }: { userId: string; facts: IntroFacts | null; now: WorkoutNow; used: ReadonlySet<string> }) {
  const [showing, setShowing] = useState<Showing | null>(null);
  const [step, setStep] = useState(0);
  const visit = useRef(false); // a card has already shown in this visit to the screen
  const snapshot = useRef<IntroFacts | null>(null); // the facts the tip was picked from
  const key = JSON.stringify(now);

  useEffect(() => {
    if (showing) {
      // Leave a card whose moment is over: a set is logged (the tour), the feature used, or the moment passed (a tip).
      if (showing.kind === 'tour') { if (now.setsLogged > 0) setShowing(null); return; }
      const f = snapshot.current;
      const m: WorkoutMoment = { ...now, screen: 'workout', shownThisVisit: false };
      if (used.has(showing.id) || (f && !tipMoment(f, showing.id, m, Date.now()))) setShowing(null);
      return;
    }
    if (visit.current) return;
    const f = introFactsOnPhone(userId, facts);
    if (!f) return;
    const r = introNow(f, { ...now, screen: 'workout', shownThisVisit: false }, Date.now());
    if (r.tour) {
      visit.current = true;
      setStep(0);
      setShowing({ kind: 'tour', part: r.tour.part, cards: r.tour.cards });
    } else if (r.tip && !used.has(r.tip)) {
      visit.current = true;
      snapshot.current = f;
      markOnPhone(userId, [{ item: r.tip, event: 'shown' }]);
      setShowing({ kind: 'tip', id: r.tip });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, showing, used, userId, facts]);

  if (!showing) return null;
  // Out of the way while the keypad is open, a rest counts down (a tip), or a sheet or the tray covers the screen.
  if (now.keypadOpen || now.phase === 'other' || (showing.kind === 'tip' && now.restRunning)) return null;

  if (showing.kind === 'tour') {
    const card = showing.cards[step];
    const last = step === showing.cards.length - 1;
    const end = () => { markOnPhone(userId, [{ item: showing.part, event: 'done' }]); setShowing(null); };
    return (
      <IntroCard
        key={card.id} label="Tour" target={TOUR_TARGET[card.id]} step={`${step + 1} of ${showing.cards.length}`} words={card.words}
        buttons={[{ label: last ? 'Done' : 'Next', main: true, onClick: last ? end : () => setStep(step + 1) }, { label: 'Skip tour', onClick: end }]}
      />
    );
  }
  const tip = tipFor(showing.id, 'workout');
  return (
    <IntroCard
      key={showing.id} label="Tip" target={TIP_TARGET[showing.id] ?? 'workout-tab'} prefer={showing.id === 'set_details' ? 'above' : 'below'} words={tip.words}
      buttons={[{ label: 'Got it', main: true, onClick: () => { markOnPhone(userId, [{ item: showing.id, event: 'done' }]); setShowing(null); } }]}
    />
  );
}
