// The app's own Show Me screen, outside the app: for looking at it, and for
// recording it for a review (docs/FORM_DEMOS.md Section 4). Open
//   /tests/form/lab/screen.html?name=<exercise name>&skin=&accent=
// or ?lift=<slug>, which shows a draft too, here only. &lesson=<step> opens its guided
// lesson there and &fault=<name> (../lesson-faults.ts) spoils one step of it for the reviewer to find.
import { createRoot } from 'react-dom/client';
import '@fontsource/anton/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/bungee/400.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import '@/styles/tokens.generated.css';
import '@/styles/globals.css';
import { ShowMe } from '@/components/show-me';
import { DEMOS, type Slug } from '@/form/lifts';
import { LESSONS } from '@/form/lessons';
import { spoiled } from '../lesson-faults';

const q = new URLSearchParams(location.search);
for (const k of ['skin', 'accent']) if (q.get(k)) document.documentElement.setAttribute(`data-${k}`, q.get(k)!);
const lift = q.get('lift') as Slug | null;
if (lift) DEMOS[lift].release = 'admin';
const guided = lift && q.get('lesson') ? LESSONS[lift] : undefined;
if (guided) {
  guided.release = 'admin';
  const load = guided.load;
  const fault = q.get('fault');
  if (fault) guided.load = async () => ({ lesson: spoiled((await load()).lesson, fault) });
}
/** As the workout screen keeps it, but in this tab only. */
const place = {
  get: () => { const kept = sessionStorage.getItem('step') ?? q.get('lesson'); return kept === 'none' ? null : Number(kept) - 1; },
  set: (n: number | null) => sessionStorage.setItem('step', n === null ? 'none' : String(n + 1)),
};
createRoot(document.getElementById('root')!).render(
  <ShowMe name={lift ? DEMOS[lift].name : q.get('name') ?? 'Barbell Back Squat'} admin muscle="Quads" note="Belt on the last set" place={guided ? place : undefined} onClose={() => {}} closeLabel="Return to workout" top={q.get('rest') ? <span className="rest-line on">Resting 0:52</span> : null} />,
);
document.body.dataset.ready = 'yes';
