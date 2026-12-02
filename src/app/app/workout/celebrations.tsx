'use client';
// Celebrations on the workout screen (spec Section 6): a puff of chalk dust on
// a logged set, a cracked screen and record card on a record. Everything draws
// in a fixed layer above the page that takes no taps, so nothing moves and
// input is never blocked. Only transform and opacity animate, to stay cheap.
import { useCallback, useEffect, useRef, useState } from 'react';
import { dustPuff, recordLook, type DustPuff, type RecordLook } from '@/rules/celebrations';

const CARD_MS = 3000;
const DUST_MS = 800;
const SHAKE_MS = 450;

// Crack lines from one point out to the screen's edges, in a 390 x 844 box.
const CRACKS = [
  ['M195 520 L170 430 L205 360 L160 250 L190 150 L150 0', 'M195 520 L260 470 L290 390 L350 330 L390 250', 'M195 520 L120 540 L80 610 L20 640 L0 720', 'M195 520 L240 600 L225 690 L280 760 L270 844', 'M195 520 L110 470 L60 400 L0 380'],
  ['M195 480 L230 400 L200 310 L250 200 L230 0', 'M195 480 L120 430 L90 340 L30 280 L0 200', 'M195 480 L290 520 L330 600 L390 620', 'M195 480 L160 580 L180 680 L130 780 L140 844', 'M195 480 L300 430 L360 360 L390 330'],
  ['M195 560 L150 470 L170 380 L110 300 L120 0', 'M195 560 L250 500 L330 480 L390 400', 'M195 560 L100 590 L50 680 L0 700', 'M195 560 L215 660 L260 740 L250 844', 'M195 560 L280 620 L300 720 L390 790', 'M195 560 L90 500 L0 470'],
];

export interface RecordCelebration { label: string; detail: string }
interface Puff { id: number; x: number; y: number; puff: DustPuff }
interface Card extends RecordCelebration { id: number; look: RecordLook; reduced: boolean }

function reducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export function useCelebrations() {
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [shaking, setShaking] = useState(false);
  const lastDust = useRef<number | null>(null);
  const lastLook = useRef<RecordLook | null>(null);
  const seq = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  }, []);
  useEffect(() => { const all = timers.current; return () => { all.forEach(clearTimeout); all.clear(); }; }, []);

  /** A set was logged: a puff rises from the main button. Off with reduced motion. */
  const dust = useCallback((button: HTMLElement | null) => {
    if (reducedMotion() || !button) return;
    const r = button.getBoundingClientRect();
    const puff = dustPuff(lastDust.current, r.width);
    lastDust.current = puff.variant;
    const id = ++seq.current;
    setPuffs((p) => [...p, { id, x: r.left + r.width / 2, y: r.top + r.height / 2, puff }]);
    later(() => setPuffs((p) => p.filter((x) => x.id !== id)), DUST_MS + 100);
  }, [later]);

  /** A record was set: the screen cracks and shakes, then the record card shows for about three seconds. */
  const record = useCallback((what: RecordCelebration) => {
    const look = recordLook(lastLook.current);
    lastLook.current = look;
    const reduced = reducedMotion();
    const id = ++seq.current;
    setCard({ ...what, id, look, reduced });
    later(() => setCard((c) => (c && c.id === id ? null : c)), CARD_MS);
    if (!reduced) {
      setShaking(true);
      later(() => setShaking(false), SHAKE_MS + 50);
    }
  }, [later]);

  const layer = (
    <div className="fx-layer" aria-hidden="true" data-testid="celebrations">
      {puffs.map(({ id, x, y, puff }) => (
        <div key={id} className="dust-puff" data-testid="dust-puff" data-variant={puff.variant}>
          {puff.grains.map((g, i) => (
            <span
              key={i} className="dust"
              style={{ left: x + g.left - g.size / 2, top: y - g.size / 2, width: g.size, height: g.size, animationDelay: `${g.delay}ms`, ['--dx' as string]: `${g.dx}px`, ['--dy' as string]: `${g.dy}px` }}
            />
          ))}
        </div>
      ))}
      {card && (
        <div key={card.id} className={`record-fx ${card.reduced ? 'reduced' : ''}`} data-skin="arcade" data-testid="record-card" data-crack={card.look.crack} data-cycle={card.look.cycle} data-look={card.look.key}>
          {!card.reduced && (
            <svg viewBox="0 0 390 844" preserveAspectRatio="none">
              {CRACKS[card.look.crack].map((d, i) => <path key={i} d={d} />)}
            </svg>
          )}
          <div className="record-card">
            <div className="lab">New personal record</div>
            <h2 className={`record-title cycle-${card.look.cycle}`}>{card.label}</h2>
            <div className="record-detail">{card.detail}</div>
          </div>
        </div>
      )}
    </div>
  );
  return { dust, record, shaking, layer };
}
