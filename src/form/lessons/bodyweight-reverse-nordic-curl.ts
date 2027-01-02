import { SIDES, V, lerp, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { BACK, leaningBack, lift as curl } from '../lifts/bodyweight-reverse-nordic-curl';
import { post } from '../lifts/bodyweight-sissy-squat';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const own = (p: Pose): Pose => { p.at = { ...p.at, sat: V(0, 0, 0), free: V(0, 0, 0) }; return p; };
/** Leaning this far back from the knees, with the trunk this far forward of the thighs, and the back this much arched. */
export const leant = (back: number, sit = 0, arch = 0) => own(leaningBack(back, sit, arch));
const rep = (d: number) => leant(BACK * d);

// ---- holding a post in front
const POST = V(0, 0.9, 0.35);
/** One hand above the other on the post. */
function holding(back: number): Pose {
  const p = leaningBack(back);
  p.at = { sat: V(0, 0, 0), post: POST.clone() };
  for (const [k, s] of SIDES) p.arm[k] = { hand: POST.clone().add(V(0, s * 0.06, 0)), pole: V(s * 0.75, -1, 0.1), girdle: [0, -0.008, lerp(0, 0.02, back / 15)], front: V(0, 0.3, 1), thumb: V(0, 1, 0), over: V(s, 0, 0.5) };
  return p;
}

// ---- the way out: back onto the heels, then the hands to the floor ahead
const PALM = 0.0575;
const HANDS = leant(66, 74);
function sitting(t: number): Pose {
  const [back, sit] = along([[0, BACK, 0], [0.7, BACK, 0], [1, BACK - 3, 0], [2.7, 66, 74], [2.9, 66, 74], [4.7, 62, 128]], t);
  const reach = smooth(part(t, 3.1, 4.8));
  const p = leant(back, sit);
  // The hands come in beside the knees, then down onto the floor in front of the pad.
  for (const [k, s] of SIDES) {
    const a = p.arm[k];
    const fingers = a.open!.fingers.clone().lerp(V(0, 0, 1), reach).normalize();
    const up = a.open!.back.clone().lerp(V(0, 1, 0), reach);
    if (t > 2.9) a.hand = HANDS.arm[k].hand.clone().lerp(V(s * 0.22, PALM, 0.3), reach);
    // The elbows stay out to the sides on the way down.
    a.pole!.lerp(V(s, 0.1, -0.5), smooth(part(t, 2.2, 3.2)));
    a.open = { fingers, back: up.addScaledVector(fingers, -up.dot(fingers)).normalize() };
  }
  return p;
}

// ---- what each step plays
const down = (t: number) => rep(along([[0.5, 0], [3.5, 1]], t)[0]);
const up = (t: number) => rep(along([[0.4, 1], [2.3, 0]], t)[0]);
const folding = (t: number) => { const [back, sit] = along([[0.4, 0, 0], [1.9, 36, 44], [2.8, 36, 44], [4, 0, 0], [4.3, 0, 0], [6.5, BACK, 0], [7, BACK, 0]], t); return leant(back, sit); };
const arching = (t: number) => { const [back, arch] = along([[0.4, 0, 0], [1.9, 22, 34], [2.8, 22, 34], [4, 0, 0], [4.3, 0, 0], [6.5, BACK, 0], [7, BACK, 0]], t); return leant(back, 0, arch); };
const easier = (t: number) => holding(along([[0.8, 0], [3, 15], [3.5, 15], [5.3, 0]], t)[0]);

const once = repSeconds(curl);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 5, dist: 3.4, at: [0, 0.62, -0.05] };
const line = (F: Frames): Mark[] => { const pts = [F.SL.o, F.TL.o, F.UL.o].map((v) => outer(v, 0.26)); return [{ line: pts }, ...pts.map((dot) => ({ dot }))]; };
/** Straight up from the knee, to see the lean against. */
const upright = (F: Frames): Mark => ({ line: [outer(F.SL.o, 0.26), outer(F.SL.o, 0.26).add(V(0, 0.95, 0))], dash: true });

export const lesson: Lesson = {
  name: curl.name,
  lift: {
    ...curl,
    gear(m) {
      const g = curl.gear(m);
      const { root: stand } = post(m, POST);
      g.root.add(stand);
      return { root: g.root, parts: { ...g.parts, support: stand }, move(p) { stand.visible = !!p.at?.post; } };
    },
  },
  rests: { ground: {}, post: POST },
  steps: [
    {
      title: 'Kneel tall', text: 'Kneel on a thick pad, knees hip width apart, tops of your feet flat behind you. Keep the space behind you clear.',
      seconds: 8.2, still: 4.6, view: ANGLE, then: { view: { az: 130, el: 16, dist: 2.3, at: [0, 0.3, -0.2] }, from: 2, until: 5 }, pose: () => rep(0),
      marks: (rig, t) => (t > 2.8 && t < 5.2 ? [{ dot: rig.F.FL.o.clone(), label: 'Tops of feet flat', side: -1, dy: 50 }] : []),
    },
    {
      title: 'One straight line', text: 'Tighten your middle and squeeze your buttocks. Knees, hips and shoulders make one straight line. Keep it the whole time.',
      seconds: 6.8, still: 3.4, view: SIDE, pose: (t) => ({ ...rep(0), brace: 0.6 * smooth(part(t, 0.5, 1.6)) }),
      marks: (rig, t) => (t > 1 ? line(rig.F) : []),
    },
    {
      title: 'Lean back', text: 'Breathe in. Take three seconds to lean back from your knees in one piece. Stop before your hips bend, back arches or knees hurt.',
      seconds: 7.8, still: 4, view: SIDE, pose: down, caption: (t) => (t > 3.8 ? PAUSED : ''),
      marks: (rig, t) => [...line(rig.F), ...(t > 3.5 ? [upright(rig.F), { dot: outer(rig.F.UL.o, 0.26), label: 'Far enough', side: -1 as const, dy: -60 }] : [])],
    },
    {
      title: 'Come up', text: 'Breathe out. Push your shins into the pad and bring your hips and shoulders up together.',
      seconds: 5.6, still: 1.3, view: SIDE, pose: up,
      marks: (rig, t) => (t < 2.6 ? line(rig.F) : []),
    },
    {
      title: 'Folding at the hips', text: 'Don’t sit back toward your heels. Keep your hips straight and lean back less.',
      seconds: 7.2, still: 2.3, view: SIDE, pose: folding,
      badge: (t) => (t > 0.5 && t < 3.9 ? 'Mistake' : t > 4.2 ? 'Correct' : null),
      marks: (rig) => line(rig.F),
    },
    {
      title: 'Arching your back', text: 'Don’t arch your back to go lower. Keep your ribs down and your middle tight.',
      seconds: 7.2, still: 2.3, view: SIDE, pose: arching,
      badge: (t) => (t > 0.5 && t < 3.9 ? 'Mistake' : t > 4.2 ? 'Correct' : null),
      marks: (rig) => [backLine(rig.F)],
    },
    {
      title: 'Make it easier', text: 'Hold a fixed post in front of you. Lean back only a little, and let your arms help you up.',
      seconds: 6.8, still: 3.2, view: { ...ANGLE, az: 58 }, pose: easier,
      marks: (_rig, t) => (t > 0.4 && t < 3 ? [{ dot: POST.clone().add(V(0, 0.2, 0.07)), label: 'Fixed post', side: -1, dy: -50 }] : []),
    },
    {
      title: 'Done or stuck', text: 'Can’t come up? Bring your chest forward and sit back onto your heels. Hands on the floor ahead, then stand up.',
      seconds: 7.8, still: 2.8, view: { ...ANGLE, az: 72, at: [0, 0.5, 0] }, pose: sitting,
      badge: (t) => (t < 1.1 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Go a little further over weeks, not in one day. Stop if you feel pain in your knee.',
      seconds: once + 2, still: 2.2, view: ANGLE, pose: (t) => rep(t < once ? momentAt(curl, t).depth : 0),
      caption: (t) => { if (t >= once) return 'Finished? Hands on the floor, one foot at a time'; const p = curl.phases[momentAt(curl, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
