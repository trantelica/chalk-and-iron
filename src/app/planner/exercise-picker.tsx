'use client';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { exerciseLabel, filterExercises, type PickableExercise } from '@/rules/exercise-search';

// The planner's exercise picker (fix-order item 10, spec Section 5): a search
// box in place of a 240-item drop-down. A combobox: type to narrow the list by
// name, Up and Down move, Enter chooses, Escape closes. The list is drawn on
// the page itself so a table's scroll box cannot clip it.
//
// `value` is the chosen exercise; null makes a picker that only adds (it shows
// the placeholder and empties itself after each choice). The caller decides
// which exercises are offered (archived ones, lifts against cardio).
export function ExercisePicker({ label, options, value, placeholder = 'Pick an exercise', onPick, className }: {
  label: string; options: PickableExercise[]; value: string | null; placeholder?: string; onPick: (id: string) => void; className?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; width: number } | null>(null);

  const current = options.find((x) => x.id === value) ?? null;
  const shown = useMemo(() => filterExercises(options, typed), [options, typed]);
  const at = Math.min(active, shown.length - 1);

  const place = () => {
    const r = input.current?.getBoundingClientRect();
    if (r) setBox({ left: r.left, top: r.bottom + 2, width: Math.max(r.width, 260) });
  };
  useLayoutEffect(() => { if (open) place(); }, [open, typed]);
  useEffect(() => {
    if (!open) return;
    const move = (ev: Event) => { if (!list.current?.contains(ev.target as Node)) place(); };
    window.addEventListener('scroll', move, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', move, true); window.removeEventListener('resize', place); };
  }, [open]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at, open, typed]);

  const close = () => { setOpen(false); setTyped(''); };
  const choose = (x: PickableExercise) => { close(); input.current?.blur(); if (x.id !== value) onPick(x.id); };
  const openList = () => { if (!open) { setActive(Math.max(0, options.findIndex((x) => x.id === value))); setOpen(true); } };

  const onKey = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (!open) openList(); else setActive(Math.min(at + 1, shown.length - 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (!open) openList(); else setActive(Math.max(at - 1, 0)); }
    else if (ev.key === 'Enter') { if (open) { ev.preventDefault(); if (shown[at]) choose(shown[at]); } }
    else if (ev.key === 'Escape') { if (open) { ev.preventDefault(); ev.stopPropagation(); close(); } }
    else if (ev.key === 'Tab') close();
  };

  return (
    <span className={`ex-picker ${className ?? ''}`.trim()}>
      <input
        ref={input} type="text" role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={open} aria-haspopup="listbox"
        aria-controls={listId} aria-activedescendant={open && shown[at] ? `${uid}-o-${shown[at].id}` : undefined}
        autoComplete="off" spellCheck={false} placeholder={placeholder}
        value={open && typed !== '' ? typed : current ? exerciseLabel(current) : ''}
        onFocus={(ev) => { ev.currentTarget.select(); openList(); }}
        onClick={openList}
        onChange={(ev) => { setTyped(ev.target.value); setActive(0); setOpen(true); }}
        onKeyDown={onKey}
        onBlur={close}
      />
      {open && box && createPortal(
        <ul ref={list} id={listId} role="listbox" aria-label={`${label} choices`} className="ex-picker-list" style={{ left: box.left, top: box.top, width: box.width }}
          // Keep the box focused while the list is pressed, so a click chooses before the blur closes it.
          onMouseDown={(ev) => ev.preventDefault()}>
          {shown.length === 0
            ? <li role="presentation" className="ex-picker-none">No exercise matches.</li>
            : shown.map((x, i) => (
              <li key={x.id} id={`${uid}-o-${x.id}`} role="option" aria-selected={i === at} className={x.id === value ? 'is-current' : undefined}
                onMouseMove={() => { if (i !== at) setActive(i); }} onClick={() => choose(x)}>{exerciseLabel(x)}</li>
            ))}
        </ul>,
        document.body,
      )}
    </span>
  );
}
