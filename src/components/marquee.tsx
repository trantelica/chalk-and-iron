'use client';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** Sideways speed of a scrolling name or note, in pixels a second. */
export const MARQUEE_PX_PER_SECOND = 35;
/** Seconds a scrolling name or note rests at each end. */
export const MARQUEE_REST_SECONDS = 2;

/**
 * The timing of one pass of the animation, for text that overflows its box by
 * `distance` pixels. The animation alternates (there, then back), so each pass
 * is half a rest, the slide, and half a rest: the two halves at an end make
 * a full rest. `restPercent` is how much of a pass each half rest takes, which
 * the keyframes need. Null when the text fits.
 */
export function marqueeTiming(distance: number): { seconds: number; restPercent: number } | null {
  if (!(distance > 0)) return null;
  const seconds = distance / MARQUEE_PX_PER_SECOND + MARQUEE_REST_SECONDS;
  return { seconds: Math.round(seconds * 100) / 100, restPercent: Math.round((MARQUEE_REST_SECONDS / 2 / seconds) * 10000) / 100 };
}

/**
 * One line of text that never wraps (spec Section 5, "Active workout"). Text
 * that fits stays still. Text wider than its box slides slowly sideways and
 * back, resting at each end, so the whole of it can be read without taking
 * more height. With Reduce Motion on, it stays still and ends with "…".
 * It measures itself when its text or its width changes, and hands the
 * distance to the CSS animation as --marquee-distance. The keyframes are
 * written per box, because the rest at each end must stay about two seconds
 * whatever the distance, and keyframe percentages cannot come from a variable.
 */
export function Marquee({ text, children, className }: { text: string; children?: ReactNode; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);
  const name = `marquee${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const timing = distance > 1 ? marqueeTiming(distance) : null;
  // The keyframes live in the page head, not in the box, so a screen reader never reads them as part of the name.
  const rest = timing?.restPercent;
  useEffect(() => {
    if (rest === undefined) return;
    const el = document.createElement('style');
    el.textContent = `@keyframes ${name} { 0%, ${rest}% { transform: translateX(0); } ${100 - rest}%, 100% { transform: translateX(-${distance}px); } }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [name, rest, distance]);
  const style = timing ? ({ '--marquee-distance': `${distance}px`, '--marquee-seconds': `${timing.seconds}s`, '--marquee-name': name } as CSSProperties) : undefined;
  return (
    <span ref={box} className={`marquee${timing ? ' scrolls' : ''}${className ? ` ${className}` : ''}`} style={style} data-scrolls={timing ? 'true' : 'false'}>
      <span className="marquee-in">{children ?? text}</span>
    </span>
  );
}
