'use client';
// One small card of the feature introduction (spec Section 5, design Section
// 14): the words, an arrow pointing at the real control, and its buttons. It
// is drawn over the screen, beside its control, and never moves the layout, so
// the workout screen still fits one screen. Its body lets taps through to what
// is behind it; only its buttons catch taps. With no control to point at (it is
// off screen, or not drawn), the card floats at the bottom with no arrow.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

export interface CardButton {
  label: string;
  /** The main button is filled. */
  main?: boolean;
  onClick?: () => void;
  /** Goes to a page of this app. */
  href?: string;
  /** Opens a page outside the app in a new tab. */
  external?: string;
}

interface Place { top: number; left: number; arrowX: number; side: 'below' | 'above' | 'floating' }

const GAP = 12;
const EDGE = 12;

/** The card's place: beside the control, below it when there is room, else above it, else floating at the bottom. */
function placeCard(target: Element | null, card: HTMLElement, prefer: 'below' | 'above'): Place {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const floating: Place = { top: Math.max(EDGE, vh - h - EDGE - 8), left: Math.max(EDGE, (vw - w) / 2), arrowX: 0, side: 'floating' };
  if (!target) return floating;
  const r = target.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return floating;
  const cx = r.left + r.width / 2;
  const left = Math.min(Math.max(EDGE, cx - w / 2), Math.max(EDGE, vw - w - EDGE));
  const arrowX = Math.min(Math.max(20, cx - left), w - 20);
  const below = r.bottom + GAP + h <= vh - EDGE ? { top: Math.max(r.bottom + GAP, EDGE), left, arrowX, side: 'below' as const } : null;
  const above = r.top - GAP - h >= EDGE ? { top: r.top - GAP - h, left, arrowX, side: 'above' as const } : null;
  return (prefer === 'above' ? above ?? below : below ?? above) ?? floating;
}

export function IntroCard({ target, label, step, words, buttons, children, scrollToTarget = false, prefer = 'below' }: {
  /** The control it points at: the value of its data-intro attribute. */
  target: string;
  /** What the card is, for a screen reader and the tests ("Tour" or "Tip"). */
  label: 'Tour' | 'Tip';
  /** "1 of 4", for a tour card. */
  step?: string;
  words: string;
  buttons: CardButton[];
  children?: React.ReactNode;
  /** Bring the control into view first (Home scrolls; the workout screen never does). */
  scrollToTarget?: boolean;
  /** Which side of the control to sit on when both have room. */
  prefer?: 'below' | 'above';
}) {
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!scrollToTarget) return;
    document.querySelector(`[data-intro="${target}"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  }, [target, scrollToTarget]);

  useLayoutEffect(() => {
    if (!mounted) return;
    const measure = () => {
      if (!card.current) return;
      const next = placeCard(document.querySelector(`[data-intro="${target}"]`), card.current, prefer);
      setPlace((p) => (p && p.top === next.top && p.left === next.left && p.arrowX === next.arrowX && p.side === next.side ? p : next));
    };
    measure();
    const iv = setInterval(measure, 300);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { clearInterval(iv); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [mounted, target, words, children, prefer]);

  if (!mounted) return null;
  return createPortal(
    <div
      ref={card} className={`intro-card ${place?.side ?? 'floating'}`} role="note" aria-label={label} data-intro-card={label.toLowerCase()}
      style={{ top: place?.top ?? 0, left: place?.left ?? EDGE, visibility: place ? 'visible' : 'hidden', ['--arrow-x' as string]: `${place?.arrowX ?? 24}px` }}
    >
      <span className="intro-arrow" aria-hidden="true" />
      {step && <div className="intro-step">{step}</div>}
      <div className="intro-words">{words}</div>
      {children}
      <div className="intro-actions">
        {buttons.map((b) => b.href ? (
          <Link key={b.label} className={`intro-btn ${b.main ? 'main' : ''}`} href={b.href}>{b.label}</Link>
        ) : b.external ? (
          <a key={b.label} className={`intro-btn ${b.main ? 'main' : ''}`} href={b.external} target="_blank" rel="noreferrer">{b.label}</a>
        ) : (
          <button key={b.label} type="button" className={`intro-btn ${b.main ? 'main' : ''}`} onClick={b.onClick}>{b.label}</button>
        ))}
      </div>
    </div>,
    document.body,
  );
}

/** The address to open on a computer, with Copy and Share (Share opens the iPhone's share sheet, to AirDrop it to a Mac or text or email it to oneself). */
export function ComputerAddress({ address, light = false }: { address: string; light?: boolean }) {
  const [canShare, setCanShare] = useState(false);
  const [copy, setCopy] = useState<'' | 'copied' | 'failed'>('');
  useEffect(() => setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'), []);
  const btn = light ? 'intro-btn' : 'btn small';
  return (
    <div className={light ? 'intro-address' : 'address-box'}>
      <code aria-label="Address to open on a computer">{address}</code>
      <span className="row">
        <button
          type="button" className={btn}
          onClick={async () => {
            try { await navigator.clipboard.writeText(address); setCopy('copied'); } catch { setCopy('failed'); }
            setTimeout(() => setCopy(''), 3000);
          }}
        >Copy</button>
        {canShare && <button type="button" className={btn} onClick={() => { void navigator.share({ url: address }).catch(() => {}); }}>Share</button>}
        <span className="muted" aria-live="polite">{copy === 'copied' ? 'Copied.' : copy === 'failed' ? 'Could not copy. Select the address and copy it yourself.' : ''}</span>
      </span>
    </div>
  );
}
