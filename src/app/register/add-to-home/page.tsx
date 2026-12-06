'use client';
import { useEffect, useState } from 'react';
import { IPHONE_IN_SAFARI, isHomeScreenApp } from '@/lib/setup-steps';

// Add to Home Screen (stage 6B, redesigned after the first friend test, 5 Dec
// 2026). Shown after the passkey when the Join page was open in Safari, and
// from Home's Get set up panel. The page needs no sign-in and has its own
// address, so "Skip for now" or a bookmark can bring a person back to it later
// (6E fix: it says iPhone, in Safari, at the top, and offers the bookmark). Notifications work only from the home screen.
// One step per screen: one picture, a few words, a big Next. The steps follow
// Nate's own iPhone on iOS 26 in Safari's default layout (his screenshots,
// 5 Dec): the three-line button at the left of the address bar, Share, View
// More, Add to Home Screen, Open as Web App on, Add.

type Shot = {
  /** An image in public/add-to-home/, or null for the drawn stand-in. */
  file: string | null;
  alt: string;
  /** Which part of a tall screenshot to show, from the top (0) to the bottom (100). */
  focus?: number;
};
type Step = { line: string; hint?: string; shot: Shot };

// Where a real screenshot goes: put the image in public/add-to-home/ and set
// `file` to its name. The picture box shows the part named by `focus`, large
// enough to read; the file itself is left as it is.
const STEPS: Step[] = [
  { line: 'Tap the three-line button at the bottom left.', hint: 'Tip: tap Next to see all six steps first.', shot: { file: '1-page-menu.png', alt: 'Safari, with the three-line button at the left end of the address bar', focus: 100 } },
  { line: 'Tap Share.', shot: { file: '2-share.png', alt: 'The menu that opens, with Share', focus: 50 } },
  { line: 'Tap View More.', hint: 'The round button at the bottom right.', shot: { file: '3-view-more.png', alt: 'The share sheet, with an arrow pointing at View More', focus: 100 } },
  { line: 'Tap Add to Home Screen.', hint: 'Near the bottom of the list.', shot: { file: '4-add-to-home-screen.png', alt: 'The longer list, with an arrow pointing at Add to Home Screen', focus: 100 } },
  { line: 'Keep Open as Web App on. Tap Add.', hint: 'Add is at the top right.', shot: { file: '5-add.png', alt: 'The Add to Home Screen sheet: Chalk and Iron, Open as Web App on, and Add at the top right', focus: 0 } },
  { line: 'Find Chalk and Iron on your Home Screen. Tap it.', hint: "It asks for Face ID one last time. That's expected.", shot: { file: null, alt: 'The Home Screen, with the Chalk and Iron icon' } },
];

/** A plain drawing of a Home Screen with the Chalk and Iron icon, in theme colors only. */
function HomeScreenDrawing() {
  return (
    <div className="mock-phone mock-home">
      <div className="mock-grid">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="mock-app" />)}
        <span className="mock-app-wrap"><span className="mock-app mine mock-target" /><span className="mock-app-name">Chalk and Iron</span></span>
      </div>
    </div>
  );
}

function Picture({ shot }: { shot: Shot }) {
  if (shot.file) {
    return (
      <figure className="walk-shot">
        <img src={`/add-to-home/${shot.file}`} alt={shot.alt} style={{ objectPosition: `50% ${shot.focus ?? 50}%` }} />
      </figure>
    );
  }
  return <figure className="walk-shot" role="img" aria-label={shot.alt}><HomeScreenDrawing /></figure>;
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
      <p className="lead walk-for">{IPHONE_IN_SAFARI}</p>
      <div className="lab" aria-live="polite">Step {at + 1} of {STEPS.length}</div>
      <Picture shot={step.shot} />
      <p className="lead walk-line">{step.line}</p>
      <p className="muted walk-hint">{step.hint ?? ''}</p>
      {!last && <button type="button" className="btn primary" onClick={() => setAt(at + 1)}>Next</button>}
      <div className="row spread">
        {at > 0 ? <button type="button" className="btn small" onClick={() => setAt(at - 1)}>Back</button> : <span />}
        <a className="btn small link-btn" href="/app">Skip for now</a>
      </div>
      <p className="muted walk-later">Or bookmark this page and come back any time.</p>
    </main>
  );
}
