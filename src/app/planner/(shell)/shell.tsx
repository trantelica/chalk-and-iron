'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { PlannerProvider, usePlannerMaybe } from '../planner-data';
import { SaveStatusLine } from '../save-status-line';
import { useWaitingCount } from '@/components/coach-count';
import { IntroPlanner } from '@/components/intro-planner';
import type { IntroFacts } from '@/rules/intro';

// Four tabs only, so they stay on one line at any width. The rest live in the Menu (Nate, 27 Nov).
const TABS: [string, string][] = [['/planner/active', 'Active'], ['/planner/library', 'Library'], ['/planner/history', 'History'], ['/planner/proposals', 'Input from Coach']];
const MENU_LINKS: [string, string][] = [['/planner/vocabulary', 'Vocabulary'], ['/planner/coach-setup', 'Coach setup'], ['/planner/profile', 'Profile and gyms'], ['/planner/settings', 'Settings'], ['/planner/account', 'Account']];

// These two read and save their own rows, so they open without waiting for the library to load.
const OWN_DATA = ['/planner/coach-setup', '/planner/profile', '/planner/settings'];

export function Tabs({ tabs, label, badges }: { tabs: [string, string][]; label: string; badges?: Record<string, number | null> }) {
  const path = usePathname();
  return (
    <nav className="tabs one-line" aria-label={label}>
      {tabs.map(([href, text]) => (
        <Link key={href} href={href} data-intro={href === '/planner/library' ? 'planner-library' : undefined} className={`btn ${path === href || path.startsWith(href + '/') ? 'selected' : ''}`} aria-current={path.startsWith(href) ? 'page' : undefined}>{text}{badges?.[href] ? <span className="badge" aria-label={`${badges[href]} waiting`}>{badges[href]}</span> : null}</Link>
      ))}
    </nav>
  );
}

// The Menu button at the top right: a simple list of links.
// Escape or choosing an item closes it; a click outside closes it too.
function Menu({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const away = (ev: MouseEvent) => { if (wrap.current && !wrap.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('mousedown', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', away); };
  }, [open]);
  const links: [string, string][] = [...MENU_LINKS, ...(isAdmin ? [['/planner/admin', 'Admin'] as [string, string]] : [])];
  return (
    <div className="menu-wrap" ref={wrap}>
      <button ref={button} type="button" className="btn" data-intro="planner-menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>Menu</button>
      {open && (
        <div className="menu-list" id={id} role="group" aria-label="Planner menu">
          {links.map(([href, text]) => (
            <Link key={href} href={href} className="menu-item" aria-current={path.startsWith(href) ? 'page' : undefined} onClick={() => setOpen(false)}>{text}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Body({ children, isAdmin, introFacts }: { children: React.ReactNode; isAdmin: boolean; introFacts: IntroFacts | null }) {
  const p = usePlannerMaybe();
  const waiting = useWaitingCount();
  const path = usePathname();
  const own = OWN_DATA.some((h) => path === h || path.startsWith(h + '/'));
  return (
    <main className="page wide planner">
      {/* Home sits beside the Menu, one tap from every planner screen (Nate, 11 Dec). */}
      <div className="row spread planner-head"><h1>Planner</h1><SaveStatusLine /><div className="row tight"><Link className="btn link-btn" href="/app">Home</Link><Menu isAdmin={isAdmin} /></div></div>
      <IntroPlanner facts={introFacts} />
      <Tabs tabs={TABS} label="Planner" badges={{ '/planner/proposals': waiting }} />
      {p?.error && !own && <div className="error" role="alert">{p.error}</div>}
      {own || p?.data ? children : !p?.error && <div className="muted">Loading your library…</div>}
    </main>
  );
}

export function PlannerShell({ children, isAdmin = false, introFacts = null }: { children: React.ReactNode; isAdmin?: boolean; introFacts?: IntroFacts | null }) {
  return <PlannerProvider isAdmin={isAdmin}><Body isAdmin={isAdmin} introFacts={introFacts}>{children}</Body></PlannerProvider>;
}
