'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The week as a strip of day cards that scrolls sideways (Nate, 11 Dec): each
// day gets a card wide enough to read, about three and a half fit across a
// phone, and a screen wide enough for all seven shows them in a plain row.
// The edge where more days wait fades out, as a cue that the strip scrolls;
// the fade goes once the strip reaches that end. The card marked data-focus
// (today on Home, the chosen day in the planner) is brought into view: centered
// when the strip first shows, and just enough to be seen when it changes.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function WeekStrip({ children, focus, label, className = '' }: { children: React.ReactNode; focus?: string | number | null; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const [edges, setEdges] = useState({ left: false, right: false });

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('[data-focus="true"]');
    if (card) {
      const left = card.offsetLeft; // the strip is the card's offset parent (position: relative)
      if (first.current) el.scrollLeft = left - (el.clientWidth - card.offsetWidth) / 2;
      else if (left < el.scrollLeft) el.scrollTo({ left, behavior: 'smooth' });
      else if (left + card.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollTo({ left: left + card.offsetWidth - el.clientWidth, behavior: 'smooth' });
    }
    first.current = false;
  }, [focus]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const left = el.scrollLeft > 2;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', update); ro?.disconnect(); };
  }, []);

  return (
    <div
      ref={ref}
      className={`week-row ${edges.left ? 'more-left' : ''} ${edges.right ? 'more-right' : ''} ${className}`}
      role="group"
      aria-label={edges.left || edges.right ? `${label}, scrolls sideways` : label}
      tabIndex={edges.left || edges.right ? 0 : undefined}
    >
      {children}
    </div>
  );
}
