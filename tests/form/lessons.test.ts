// The guided lessons' release block, and which exercise gets one.
import { beforeAll, describe, expect, it } from 'vitest';
import { SIDES, gripOf } from '@/form/figure';
import type { Lesson } from '@/form/lesson';
import { nearest, startsElsewhere } from '@/form/lesson';
import { LESSONS, lessonFor } from '@/form/lessons';
import { DEMOS, type Slug } from '@/form/lifts';
import { faultsOf, spoiled } from './lesson-faults';
import { rigFor } from './measure';
import { lessonBlock, lessonMotion, lessonProblems, lessonWords, loadLessonMotion, loadLessonRecord, type LessonRecord } from './lesson-record';

describe.each(Object.keys(LESSONS) as Slug[])('%s', (slug) => {
  it('may be shown as widely as it is', async () => {
    const { lesson } = await LESSONS[slug]!.load();
    expect(lesson.name).toBe(DEMOS[slug].name);
    expect(lessonBlock({ lesson, release: LESSONS[slug]!.release, lift: DEMOS[slug].release, record: loadLessonRecord(slug), motion: loadLessonMotion(slug) })).toEqual([]);
  });
});

it('fades in when a dumbbell would jump to the next step, not only a bar', async () => {
  const { steps } = (await LESSONS['dumbbell-bench-press']!.load()).lesson;
  const step = (title: string) => steps.find((s) => s.title === title)!;
  const [up, lower] = [step('Press them up'), step('Lower')];
  expect(startsElsewhere(up.pose(up.seconds), lower.pose(0))).toBe(false);
  expect(startsElsewhere(step('Lie back').pose(0), lower.pose(0))).toBe(true);
});

it.each(Object.keys(LESSONS) as Slug[])('%s: nobody visibly jumps from one step to the next', async (slug) => {
  const { steps } = (await LESSONS[slug]!.load()).lesson;
  for (let i = 1; i < steps.length; i++) {
    const [was, will] = [steps[i - 1].pose(steps[i - 1].seconds), steps[i].pose(0)];
    if (startsElsewhere(was, will)) continue;
    for (const k of ['L', 'R'] as const) expect(gripOf(was.arm[k]).distanceTo(gripOf(will.arm[k])), `${steps[i].title}: a hand`).toBeLessThan(0.05);
  }
});

it('fades in when the legs would jump while the lifter stays seated', async () => {
  const { steps } = (await LESSONS['plate-loaded-machine-angled-leg-press']!.load()).lesson;
  const i = steps.findIndex((s) => s.title === 'If you get stuck');
  expect(startsElsewhere(steps[i].pose(steps[i].seconds), steps[i + 1].pose(0))).toBe(true);
});

it('offers a lesson only for its own lift, never a draft, and to friends only when it is open', () => {
  expect(lessonFor('Barbell Front Squat', true)).toBeNull();
  expect(lessonFor('Back Squat', true)).toBeNull();
  for (const slug of Object.keys(LESSONS) as Slug[]) {
    const { release } = LESSONS[slug]!;
    expect(lessonFor(DEMOS[slug].name, true)).toBe(release === 'draft' ? null : slug);
    expect(lessonFor(DEMOS[slug].name, false)).toBe(release === 'everyone' ? slug : null);
  }
  // Each state is tried on the squat's.
  const squat = LESSONS['barbell-back-squat']!;
  const was = squat.release;
  const seen = (release: typeof was) => { squat.release = release; return [true, false].map((admin) => lessonFor('Barbell Back Squat', admin)); };
  try {
    expect(seen('draft')).toEqual([null, null]);
    expect(seen('admin')).toEqual(['barbell-back-squat', null]);
    expect(seen('everyone')).toEqual(['barbell-back-squat', 'barbell-back-squat']);
  } finally { squat.release = was; }
});

it('turns the nearest way round to the next view', () => {
  const v = (az: number) => ({ az, el: 0, dist: 1, at: [0, 0, 0] as [number, number, number] });
  expect(nearest(v(350), v(10)).az).toBe(-10);
  expect(nearest(v(-170), v(180)).az).toBe(190);
});

describe('the block itself, on a copy of the squat lesson', () => {
  let lesson: Lesson;
  let record: LessonRecord;
  let motion: ReturnType<typeof lessonMotion>;
  // The lesson's own faults are looked for once, above and in the fourth test here; these are about the record.
  const check = (o: Partial<Parameters<typeof lessonBlock>[0]> = {}) => lessonBlock({ lesson, release: 'admin', lift: 'everyone', record, motion, problems: [], ...o }).join('\n');
  beforeAll(async () => {
    lesson = (await LESSONS['barbell-back-squat']!.load()).lesson;
    motion = lessonMotion(lesson);
    record = {
      name: lesson.name, claims: [{ claim: 'A claim', judgment: true }], nate: { openToEveryone: null },
      review: { model: 'GPT', dates: ['2026-12-30'], rounds: 1, blindStandard: true, video: true, planted: { what: 'a fault', found: true }, points: [], verdict: 'pass', reason: 'It passed', words: lessonWords(lesson) },
    };
  });
  const change = (title: string, to: Partial<Lesson['steps'][number]>): Lesson => ({ ...lesson, steps: lesson.steps.map((s) => (s.title === title ? { ...s, ...to } : s)) });

  it('lets a reviewed lesson through, and stops one with no record', () => {
    expect(check()).toBe('');
    expect(check({ record: null })).toContain('it has no record');
  });
  it('stops a changed word, a moved figure and a moved pointer', () => {
    expect(check({ lesson: change('Brace', { text: 'Breathe in.' }) })).toContain('changed after its review');
    const down = lesson.steps.find((s) => s.title === 'Sit down')!;
    expect(check({ lesson: change('Sit down', { pose: (t) => { const p = down.pose(t); p.hip.z -= 0.01; return p; } }) })).toContain('its drawing moved');
    expect(check({ lesson: change('Sit down', { marks: (r, t) => { const m = down.marks!(r, t); for (const x of m) if ('dot' in x) x.dot.y += 0.02; return m; } }) })).toMatch(/moved after its review: \d+ pointer/);
  });
  it('never opens wider than its lift, and to friends only with a yes from Nate', () => {
    expect(check({ lift: 'draft' })).toContain('more people than its lift');
    expect(check({ release: 'everyone' })).toContain("Nate's yes");
    expect(check({ release: 'everyone', record: { ...record, nate: { openToEveryone: '2026-12-31' } } })).toBe('');
  });
  it('sees a bar below the safety bars, a bar through the body, and a hand off the bar', () => {
    const turn = lesson.steps.find((s) => s.title === 'Your turn')!;
    const only = (to: Partial<typeof turn>): Lesson => ({ ...lesson, steps: [{ ...turn, ...to }] });
    expect(lessonProblems(only({ pose: (t) => { const p = turn.pose(t); p.at!.bar.y -= 0.1; return p; } })).join()).toMatch(/below the safety bars/);
    expect(lessonProblems(only({ pose: (t) => { const p = turn.pose(t); p.at!.bar.z += 0.1; return p; } })).join()).toMatch(/into the body/);
    expect(lessonProblems(only({ pose: (t) => { const p = turn.pose(t); p.arm.L.hand.y += 0.03; return p; } })).join()).toMatch(/hand comes off/);
  });
});

describe('the drawing', () => {
  it.each(Object.keys(LESSONS) as Slug[])('of %s has every closed hand around what it holds, also when the wrist bends', async (slug) => {
    const { lift, steps } = (await LESSONS[slug]!.load()).lesson;
    const rig = rigFor(lift);
    for (const s of steps) for (let t = 0; t <= s.seconds; t += 0.5) {
      const p = s.pose(t);
      rig.place(p);
      for (const [k] of SIDES) if (!p.arm[k].flat) expect(rig.hands[k].root.position.distanceTo(gripOf(p.arm[k])), `${s.title}, ${t} s, ${k}`).toBeLessThan(0.001);
    }
  });
});

describe('the faults for the reviewer', () => {
  const load = async (slug: Slug) => (await LESSONS[slug]!.load()).lesson;
  it.each(Object.keys(LESSONS) as Slug[])('two or three for %s, and each one moves the drawing', async (slug) => {
    const lesson = await load(slug);
    const was = JSON.stringify(lessonMotion(lesson));
    // A lesson with no step for getting out has two: there was no other place for its third.
    expect([2, 3]).toContain(faultsOf(lesson).length);
    for (const fault of faultsOf(lesson)) expect(JSON.stringify(lessonMotion(spoiled(lesson, fault)))).not.toBe(was);
  });
  it.each<[Slug, string, string]>([
    ['barbell-back-squat', 'short', 'Put it back'], ['barbell-back-squat', 'floating', 'If you get stuck'],
    ['barbell-bench-press', 'short', 'Put it back'], ['barbell-bench-press', 'floating', 'If you get stuck'],
    ['barbell-deadlift', 'floating', 'If it’s too heavy'], ['cable-seated-row', 'floating', 'Put it back'], ['barbell-overhead-press', 'short', 'Put it back'],
    ['barbell-good-morning', 'floating', 'If you get stuck'], ['barbell-good-morning', 'short', 'Put it back'], ['barbell-seal-row', 'floating', 'Done or stuck'],
  ])('%s: the checks see the hands leave the bar too early (%s)', async (slug, fault, title) => {
    const l = spoiled(await load(slug), fault);
    expect(lessonProblems({ ...l, steps: l.steps.filter((s) => s.title === title) }).join()).toContain('before something holds it');
  });
  type Spoil = (p: ReturnType<Lesson['steps'][number]['pose']>) => void;
  const handOff: Spoil = (p) => { p.arm.L.hand = p.arm.L.hand.clone().setY(p.arm.L.hand.y + 0.02); };
  it.each<[Slug, string, string, Spoil]>([
    ['pin-machine-leg-extension', 'Straighten', 'the roller is up with no shin on it', (p) => { for (const k of ['L', 'R'] as const) p.leg[k].ankle = p.leg[k].ankle.clone().setY(p.leg[k].ankle.y - 0.12); }],
    ['pin-machine-seated-leg-curl', 'Curl', 'the thigh pad is open with the weights up', (p) => { p.at!.gate = p.hip.clone().set(1, 0, 0); }],
    ['cable-standing-fly', 'Open', 'off its handle before the weights rest', handOff],
    ['bodyweight-nordic-curl', 'Catch yourself', 'a hand slides along the floor', (p) => { if (p.arm.L.hand.y < 0.0576) p.arm.L.hand = p.arm.L.hand.clone().setZ(p.arm.L.hand.z + 0.01 * Math.random()); }],
    ['bodyweight-nordic-curl', 'Lower', 'an ankle slides under the bar that holds it', (p) => { p.leg.L.ankle = p.leg.L.ankle.clone().setZ(p.leg.L.ankle.z + 0.02 * Math.random()); }],
    ['bodyweight-reverse-nordic-curl', 'Make it easier', 'a hand comes off the support', (p) => { p.arm.L.hand = p.arm.L.hand.clone().setY(p.arm.L.hand.y + 0.1); }],
    ['bodyweight-sissy-squat', 'Lower', 'a hand comes off the support', (p) => { p.at!.free = p.hip.clone(); }],
    ['cable-pull-through', 'Hips back', 'a hand comes off the cable', handOff],
    ['cable-bayesian-curl', 'Done or stuck', 'the cable goes slack', (p) => { p.at!.handle = p.at!.handle.clone().setZ(p.at!.handle.z - 0.05); }],
    ['cable-kneeling-crunch', 'Curl down', 'off the rope before the weights rest', handOff],
    ['cable-rope-pushdown', 'Push down', 'off the rope before the weights rest', handOff],
    ['cable-overhead-triceps-extension', 'Extend', 'off the rope before the weights rest', handOff],
    ['pin-machine-seated-calf-raise', 'Raise', 'a leg goes through the thigh pad', (p) => { for (const k of ['L', 'R'] as const) p.leg[k].ankle = p.leg[k].ankle.clone().setY(p.leg[k].ankle.y + 0.1); }],
  ])('%s: the checks see a %s where %s', async (slug, title, says, spoil) => {
    const l = await load(slug);
    const steps = l.steps.filter((s) => s.title === title).map((s) => ({ ...s, pose: (t: number) => { const p = s.pose(t); spoil(p); return p; } }));
    expect(steps).toHaveLength(1);
    expect(lessonProblems({ ...l, steps }).join()).toContain(says);
  });
  it('sees a push-up whose hand lifts or slides, and a knee through the floor', async () => {
    const l = await load('bodyweight-push-up');
    const only = (title: string, pose: (p: ReturnType<Lesson['steps'][number]['pose']>, t: number) => void): string => lessonProblems({ ...l, steps: l.steps.filter((s) => s.title === title).map((s) => ({ ...s, pose: (t: number) => { const p = s.pose(t); p.arm.L.hand = p.arm.L.hand.clone(); pose(p, t); return p; } })) }).join();
    expect(only('Your turn', (p) => { p.arm.L.hand.y += 0.02; })).toContain('a hand is off the floor with a knee up');
    expect(only('Your turn', (p, t) => { p.arm.L.hand.z -= 0.04 * t; })).toContain('a hand slides along the floor');
    expect(only('Your turn', (p) => { p.hip.y -= 0.3; })).toContain('a knee goes through the floor');
  });
  it('sees a cable handle pushed past its stand', async () => {
    const l = await load('cable-seated-row');
    const steps = l.steps.filter((s) => s.title === 'Rocking').map((s) => ({ ...s, pose: (t: number) => { const p = s.pose(t); p.at!.bar.z += 0.03; return p; } }));
    expect(lessonProblems({ ...l, steps }).join()).toContain('the handle goes past its stand');
  });
  it('sees shoulder pads left up in the air', async () => {
    const l = spoiled(await load('pin-machine-standing-calf-raise'), 'floating');
    expect(lessonProblems({ ...l, steps: l.steps.filter((s) => s.title === 'Get out') }).join()).toContain('nothing holds the pads while the weights are up');
  });
});
