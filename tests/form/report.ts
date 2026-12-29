// The numbers for one lift in plain text: what a builder reads while drawing, and what its reviewer is sent.
import { DEMOS, type Slug } from '@/form/lifts';
import { motionOf, wordsOf } from './fingerprint';
import { measure } from './measure';
import { LIMITS, RecordShape, loadRecord, measuredProblems, recipeProblems } from './record';

const liftOf = async (slug: string) => {
  const demo = DEMOS[slug as Slug];
  if (!demo) throw new Error(`No lift is called ${slug}. There are: ${Object.keys(DEMOS).join(', ')}`);
  return (await demo.load()).lift;
};

export async function report(slug: string): Promise<{ text: string; problems: string[] }> {
  const lift = await liftOf(slug);
  const m = measure(lift);
  const brief = RecordShape.shape.brief.safeParse((loadRecord(slug) as { brief?: unknown } | null)?.brief);
  const problems = [...recipeProblems(lift), ...measuredProblems(m, brief.success ? brief.data : { setup: '', range: '', tempo: '', claims: [], targets: [], contacts: [], exceptions: [] })];
  const own = (k: string) => (brief.success ? brief.data.exceptions.find((e) => e.check === k) : undefined);
  const limit = (k: string, usual: number) => { const e = own(k); return e ? `(for this lift ${e.limit}, usually ${usual}: ${e.why})` : `(limit ${usual})`; };
  const touch = (a: string, b: string) => { const c = brief.success && brief.data.contacts.find((x) => x.a === a && x.b === b); return c ? ` (for this pair ${c.upTo} may overlap: ${c.why})` : ''; };
  const row = (k: string, v: string) => `  ${k.padEnd(28)}${v}`;
  const text = [
    `${lift.name}`, '',
    'Every lift has these checked:', ...Object.entries(LIMITS).map(([k, l]) => row(k, `${l.of(m).toFixed(1)} ${l.says} ${limit(k, l.limit)}`)), '',
    'Gaps under 3 cm over the whole rep, in cm (below zero, one presses into the other):', ...m.gaps.map((g) => row(`${g.a} + ${g.b}`, `${g.cm} at depth ${g.depth}${g.most === null ? '' : `; never more than ${g.most} the whole rep`}${touch(g.a, g.b)}`)), '',
    'At nine moments, start to far end (angles in degrees, 180 is straight; lengths in cm):', ...Object.entries(m.numbers).map(([k, v]) => row(k, v.map((x) => x.toFixed(1).padStart(7)).join(''))), '',
    problems.length ? `Outside a limit:\n${problems.map((p) => `  ${p}`).join('\n')}` : 'Every number is inside its limit.',
    ...(brief.success ? [] : ['', 'There is no complete brief yet, so its own targets were not checked.']), '',
  ].join('\n');
  return { text, problems };
}

export async function fingerprint(slug: string) {
  const lift = await liftOf(slug);
  const moving = lift.phases.flatMap((p, i) => (p.from === p.to ? [] : [i]));
  return { slug, views: lift.views, moving, words: wordsOf(lift), motion: motionOf(lift) };
}
