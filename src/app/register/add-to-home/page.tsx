'use client';
import { useEffect, useState } from 'react';
import { isHomeScreenApp } from '@/lib/setup-steps';

// Add to Home Screen (stage 6B, redesigned after the first friend test, 5 Dec
// 2026). Shown after the passkey when the Join page was open in Safari, and
// from Home's Get set up panel. Notifications work only from the home screen.
// One step per screen: one picture, a few words, a big Next. The steps follow
// Apple's iPhone User Guide for Safari on iOS 26 ("Turn a website into an app"):
// in the default layout Share sits behind the ••• (Page Menu) button.

type Drawing = 'menu' | 'share' | 'add-home' | 'add' | 'icon';
type Step = { line: string; hint?: string; shot: { file: string | null; alt: string; draw: Drawing } };

// Where a real screenshot goes: put the image in public/add-to-home/ and set
// `file` to its name (for example '1-page-menu.png'). Until then the screen
// shows a simple drawn stand-in. The shot list is in the stage's pull request.
const STEPS: Step[] = [
  { line: 'Tap ••• at the bottom right.', hint: 'Tip: tap Next to see all five steps first.', shot: { file: null, alt: 'Safari, with the ••• button at the bottom right', draw: 'menu' } },
  { line: 'Tap Share.', shot: { file: null, alt: 'The ••• menu, with Share', draw: 'share' } },
  { line: 'Tap Add to Home Screen.', hint: "Don't see it? Tap More, or scroll down.", shot: { file: null, alt: 'The share sheet, with Add to Home Screen', draw: 'add-home' } },
  { line: 'Keep Open as Web App on. Tap Add.', shot: { file: null, alt: 'The Add to Home Screen sheet: Open as Web App on, and Add at the top right', draw: 'add' } },
  { line: 'Find Chalk and Iron on your Home Screen. Tap it.', hint: "It asks for Face ID one last time. That's expected.", shot: { file: null, alt: 'The Home Screen, with the Chalk and Iron icon', draw: 'icon' } },
];

/** A plain drawing of the iPhone screen, in theme colors only, until the real screenshot is in. */
function StandIn({ draw }: { draw: Drawing }) {
  const page = (
    <div className="mock-page">
      <span className="mock-bar" /><span className="mock-bar short" /><span className="mock-bar" />
    </div>
  );
  const address = (target: boolean) => (
    <div className="mock-address"><span className="mock-url">chalkandiron</span><span className={`mock-dots${target ? ' mock-target' : ''}`}>•••</span></div>
  );
  if (draw === 'icon') {
    return (
      <div className="mock-phone mock-home">
        <div className="mock-grid">
          {Array.from({ length: 7 }, (_, i) => <span key={i} className="mock-app" />)}
          <span className="mock-app-wrap"><span className="mock-app mine mock-target" /><span className="mock-app-name">Chalk and Iron</span></span>
        </div>
      </div>
    );
  }
  if (draw === 'menu') return <div className="mock-phone">{page}{address(true)}</div>;
  if (draw === 'share') {
    return (
      <div className="mock-phone">
        {page}
        <div className="mock-menu"><span className="mock-row" /><span className="mock-row mock-target">Share</span><span className="mock-row" /></div>
        {address(false)}
      </div>
    );
  }
  if (draw === 'add-home') {
    return (
      <div className="mock-phone">
        {page}
        <div className="mock-sheet"><span className="mock-row" /><span className="mock-row" /><span className="mock-row mock-target">Add to Home Screen</span><span className="mock-row" /></div>
      </div>
    );
  }
  return (
    <div className="mock-phone">
      <div className="mock-sheet tall">
        <div className="mock-sheet-top"><span className="mock-word">Cancel</span><span className="mock-word mock-target">Add</span></div>
        <div className="mock-row named"><span className="mock-app mine small" />Chalk and Iron</div>
        <div className="mock-row switch-row">Open as Web App<span className="mock-switch on" /></div>
      </div>
    </div>
  );
}

function Picture({ shot }: { shot: Step['shot'] }) {
  if (shot.file) return <figure className="walk-shot"><img src={`/add-to-home/${shot.file}`} alt={shot.alt} /></figure>;
  return <figure className="walk-shot" role="img" aria-label={shot.alt}><StandIn draw={shot.draw} /></figure>;
}

export default function AddToHome() {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (isHomeScreenApp()) window.location.replace('/app');
  }, []);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;

  return (
    <main className="page walk">
      <h1>Add to Home Screen</h1>
      <div className="lab" aria-live="polite">Step {at + 1} of {STEPS.length}</div>
      <Picture shot={step.shot} />
      <p className="lead walk-line">{step.line}</p>
      <p className="muted walk-hint">{step.hint ?? ''}</p>
      {!last && <button type="button" className="btn primary" onClick={() => setAt(at + 1)}>Next</button>}
      <div className="row spread">
        {at > 0 ? <button type="button" className="btn small" onClick={() => setAt(at - 1)}>Back</button> : <span />}
        <a className="btn small link-btn" href="/app">Skip for now</a>
      </div>
    </main>
  );
}
