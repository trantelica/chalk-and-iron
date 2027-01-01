import { SIDES, V, at, lerp, type Frames } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as abduction } from '../lifts/pin-machine-hip-abduction';
import { LOCK, PIN, lifterOn, station, thighGear } from '../thigh-station';
import { HIP } from '../thighs';

/** How wide the thighs are with the weights down and at the far end of a rep, and while the lifter gets in. */
const [START, FAR, ENTRY] = [8, 36, 22];
const MACHINE = station(1, START, ENTRY, 192);
const me = lifterOn(MACHINE);
export const rep = (d: number, lean?: number) => me.rep(lerp(START, FAR, d), lean);

const going = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const returning = (t: number) => rep(along([[0.4, 1], [2.9, 0]], t)[0]);
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.45], [2, 0.4], [3.8, 0]], t)[0]);
/** Rocking forward to throw the knees apart; then a clean rep. */
function rocking(t: number) {
  const [d, lean] = along([[0.2, 0, -12], [1.4, 1, 24], [1.9, 1, 24], [3.2, 0, -12], [3.6, 0, -12], [5.1, 1, -12], [5.6, 1, -12], [8, 0, -12]], t);
  return rep(d, lean);
}

const once = repSeconds(abduction);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...abduction.view };
const FRONT: View = { az: 8, el: 24, dist: 3.6, at: [0, 0.66, 0.05] };
const SIDE: View = { az: 90, el: 8, dist: 3.5, at: [0, 0.76, 0] };
/** Wide enough for the lifter standing in front of the seat. */
const ROOM: View = { az: 52, el: 14, dist: 4.5, at: [0, 0.84, 0] };
const LEVER: View = { az: 74, el: 24, dist: 2.9, at: [0.2, 0.62, -0.05] };
/** Which way each knee goes: 1 is apart. */
const knees = (F: Frames, by: number): Mark[] => SIDES.map(([k, s]) => { const o = F[`S${k}`].o.clone().add(V(0, 0.1, 0)); return { arrow: [o, o.clone().add(V(s * by, 0, 0))] }; });
const trunk = (F: Frames): Mark => ({ line: [outer(F.P.o, 0.24), outer(at(F.C, 0, 0.27, 0), 0.24)] });
/** Beside each thigh, where its pad is. */
const padSpots = (F: Frames): Mark[] => SIDES.map(([k, s]): Mark => ({ dot: at(F[`T${k}`], 0.09, 0.33, 0.06), ...(k === 'L' ? { label: 'Above your knee', side: 1, dy: 60 } : {}) }));

export const lesson: Lesson = {
  name: abduction.name,
  lift: { ...abduction, gear: (m) => thighGear(m, MACHINE) },
  rests: { thighs: MACHINE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5.2, still: 4.6, view: { az: 205, el: 15, dist: 2.3, at: [-0.5, 0.6, -0.85] }, pose: me.crouched,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Sit down', text: 'Sit with your hips and back against the pads. Put each foot on its rest, legs between the thigh pads.',
      seconds: me.IN + 1.5, still: me.IN + 0.4, view: ROOM, then: { view: { ...FRONT, az: 24, dist: 3.7 }, from: 2.3 }, pose: me.entering,
      marks: (rig, t) => (t > me.IN - 0.2 ? SIDES.map(([k]): Mark => ({ dot: at(rig.F[`F${k}`], 0, -0.06, 0.06), ...(k === 'L' ? { label: 'Feet on the rests', side: 1, dy: 30 } : {}) })) : []),
    },
    {
      title: 'Set the width', text: 'Use the lever to bring the pads in until your knees are close together. Make sure it locks.',
      seconds: 6.2, still: 4, view: LEVER, pose: me.setting,
      marks: (rig, t) => (t > 1.2 && t < 2.8 ? knees(rig.F, -0.13) : t > 3.1 ? [{ dot: LOCK.clone(), label: 'Locked', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Check the pads', text: 'They press on the outside of your legs, just above your knees. Keep your fingers clear of moving parts.',
      seconds: 6, still: 3, view: FRONT, pose: () => rep(0),
      marks: (rig, t) => (t > 0.5 ? padSpots(rig.F) : []),
    },
    {
      title: 'Get set', text: 'Press your hips and back into the pads. Hold the handles and tighten your middle.',
      seconds: 5.2, still: 3, view: SIDE, pose: (t) => ({ ...rep(0), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [trunk(rig.F), { dot: outer(at(rig.F.C, 0, 0.12, 0), 0.24), label: 'Back on the pad', side: -1, dy: -40 }] : []),
    },
    {
      title: 'Press out', text: 'Breathe out. Press your knees apart smoothly. Stop when you can’t go wider without leaning, and hold briefly.',
      seconds: 6, still: 3.6, view: FRONT, pose: going, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.4 && t < 1.9 ? knees(rig.F, 0.16) : t > 2.8 ? [{ dot: at(rig.F.P, 0.15, 0.03, -0.02), label: 'Side of your hip', side: 1, dy: -80 }] : []),
    },
    {
      title: 'Return', text: 'Breathe in. Take two to three seconds to bring your knees back together. Don’t let the weights drop.',
      seconds: 5.6, still: 1.6, view: FRONT, pose: returning,
      marks: (rig, t) => (t > 0.5 && t < 2.7 ? knees(rig.F, -0.13) : []),
    },
    {
      title: 'Rocking', text: 'Don’t rock your body or throw your knees apart. Keep your back on the pad. If you can’t, use less weight.',
      seconds: 8.2, still: 1.7, view: { ...SIDE, az: 66, el: 12 }, pose: rocking,
      badge: (t) => (t > 0.5 && t < 3 ? 'Mistake' : t > 3.5 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F)],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Bring your knees back slowly until the weights rest. Use less weight next time.',
      seconds: 5.2, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Get out', text: 'Let the weights rest first. Use the lever to open the pads, take your feet off the rests and stand up.',
      seconds: me.OUT + me.DONE + me.IN + 0.2, still: 0.9, view: { ...ANGLE, az: -38, dist: 4 }, then: { view: ROOM, from: 1.3 }, pose: me.leaving,
      marks: (_rig, t) => (t < 1.5 ? [{ dot: V(-0.64, 0.64, HIP.z - 0.44), label: 'Weights down first', side: 1, dy: 96 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your hip or back.',
      seconds: once * 2 + 1.8, still: 2.3, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(abduction, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Let the weights rest'; const p = abduction.phases[momentAt(abduction, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
