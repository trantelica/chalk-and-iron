import { SIDES, V, at, lerp, type Frames } from '../figure';
import { type Lesson, type Mark } from '../lesson';
import { along } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as adduction } from '../lifts/pin-machine-hip-adduction';
import { LOCK, lifterOn, station, thighGear } from '../thigh-station';

/** How wide the thighs are with the weights down and at the far end of a rep, and while the lifter gets in. */
const [START, FAR, ENTRY] = [40, 9, 9];
const MACHINE = station(-1, START, ENTRY, 10);
const me = lifterOn(MACHINE);
export const rep = (d: number, lean?: number) => me.rep(lerp(START, FAR, d), lean);

const going = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const returning = (t: number) => rep(along([[0.4, 1], [2.9, 0]], t)[0]);
/** The pads start this wide by mistake; the lever brings them in; then a clean rep. */
const TOO_WIDE = 58;
const [LOOKS, IN_PLACE] = [1.2, 5.2];
const wide = (t: number) => (t < IN_PLACE ? me.adjusting(Math.max(0, t - LOOKS), TOO_WIDE, START) : rep(along([[IN_PLACE + 0.1, 0], [6.6, 1], [7, 1], [9.2, 0]], t)[0]));

const once = repSeconds(adduction);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...adduction.view };
const FRONT: View = { az: 8, el: 24, dist: 3.6, at: [0, 0.66, 0.05] };
const LEVER: View = { az: 74, el: 24, dist: 2.9, at: [0.2, 0.62, -0.05] };
/** Which way each knee goes: 1 is apart. */
const knees = (F: Frames, by: number): Mark[] => SIDES.map(([k, s]) => { const o = F[`S${k}`].o.clone().add(V(0, 0.1, 0)); return { arrow: [o, o.clone().add(V(s * by, 0, 0))] }; });
/** Beside each thigh, where its pad is. */
const padSpots = (F: Frames): Mark[] => SIDES.map(([k, s]): Mark => ({ dot: at(F[`T${k}`], -0.09, 0.33, 0.06), ...(k === 'L' ? { label: 'Inside your thigh', side: 1, dy: 90 } : {}) }));

export const lesson: Lesson = {
  name: adduction.name,
  lift: { ...adduction, gear: (m) => thighGear(m, MACHINE) },
  rests: { thighs: MACHINE },
  steps: [
    {
      title: 'Open the pads', text: 'Open the pads slowly with the lever. Stop at a mild stretch or sooner, never pain. Make sure the lever locks.',
      seconds: 7.6, still: 4, view: LEVER, pose: me.setting,
      marks: (rig, t) => (t > 1.2 && t < 2.8 ? knees(rig.F, 0.14) : t > 3.1 ? [{ dot: LOCK.clone(), label: 'Locked', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Check the pads', text: 'They press on the inside of your thighs, above your knees. Keep your fingers clear of moving parts.',
      seconds: 6, still: 3, view: FRONT, pose: () => rep(0),
      marks: (rig, t) => (t > 0.5 ? padSpots(rig.F) : []),
    },
    {
      title: 'Squeeze in', text: 'Breathe out. Squeeze your knees toward each other smoothly. Stop just before the pads touch, and hold briefly.',
      seconds: 6, still: 3.6, view: FRONT, pose: going, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.4 && t < 1.9 ? knees(rig.F, -0.16) : t > 2.8 ? [{ dot: at(rig.F.TL, -0.05, 0.16, 0.06), label: 'Inner thigh', side: 1, dy: -80 }] : []),
    },
    {
      title: 'Return', text: 'Breathe in. Take two to three seconds to let the pads move apart. Stop at a mild stretch.',
      seconds: 5.6, still: 1.6, view: FRONT, pose: returning,
      marks: (rig, t) => (t > 0.5 && t < 2.7 ? knees(rig.F, 0.14) : []),
    },
    {
      title: 'Starting too wide', text: 'Don’t start past a mild stretch. It can strain your inner thighs. With the weights resting, use the lever to bring the pads in.',
      seconds: 9.4, still: 0.9, view: { ...FRONT, az: 20, el: 34, dist: 3.9 }, pose: wide,
      badge: (t) => (t < LOOKS + 2.3 ? 'Mistake' : t > LOOKS + 2.6 ? 'Correct' : null),
      marks: (rig, t) => (t < LOOKS + 1.1 ? SIDES.map(([k]): Mark => ({ ring: at(rig.F[`T${k}`], -0.05, 0.2, 0.05), r: 0.09, bad: true })) : t > LOOKS + 1.3 && t < LOOKS + 2.5 ? knees(rig.F, -0.14) : []),
    },
    {
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain in your groin or hip.',
      seconds: once * 2 + 2.2, still: 2.3, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(adduction, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Weights down, then close the pads with the lever'; const p = adduction.phases[momentAt(adduction, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
