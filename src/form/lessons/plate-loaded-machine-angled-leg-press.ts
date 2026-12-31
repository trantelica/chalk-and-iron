import type { Vector3 } from 'three';
import { V, across, at, both, chestOf, elbowOf, pitched, rad, type Leg, type Pose, type Side } from '../figure';
import { strut } from '../bench';
import { box, cyl, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { ACROSS, FACE, GRIP, HELD, HIP, LEAN, LOW, UP, along as upRails, lift as press, machine, onRail } from '../lifts/plate-loaded-machine-angled-leg-press';
import { shoulderIn, type Girdle } from '../stand';

// ---- the catches: a pin on each rail that swings in under the sled (1) or out of its way (0), and its lever by the seat
const ARM = 0.15;
const LEVER = 0.35; // how far up the rail it turns, within reach of a person lying back
const swing = (lock: number) => rad(28 * lock);
const pin = (s: number, lock: number, x = 0) => onRail(s, HELD - ARM + ARM * Math.cos(swing(lock)), 0.045 + ARM * Math.sin(swing(lock)), x);
const leverWay = (lock: number) => { const a = rad(-40 * lock); return ACROSS.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)); };
const lever = (s: number, lock: number, far: number) => onRail(s, LEVER, 0.03, 0.02).addScaledVector(leverWay(lock), far);

/** The depth at which the feet are this far up the rails from the hips. */
function depthAt(far: number): number {
  let [a, b] = [-0.2, 1.4];
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (upRails(m) > far) a = m; else b = m; }
  return a;
}
/** The crossbar of the sled is a square on its corner; this is how far up the rails its lowest edge is, past the feet. */
const EDGE = (() => { const low = press.pose(0).at!.plate.clone().addScaledVector(UP, 0.2); return low.sub(onRail(0, 0, 0)).dot(UP) - upRails(0) - 0.0424; })();
/** Resting on the catches, and resting on the safety stops. */
const HUNG = depthAt(pin(0, 1).sub(onRail(0, 0, 0)).dot(UP) + 0.02 - EDGE);
const CAUGHT = depthAt(LOW + 0.025 - EDGE);
const plateAt = (d: number) => press.pose(d).at!.plate;

// ---- the body on the machine
const GIRDLE: Girdle = [0, -0.01, -0.02];
interface On { d: number; lock: number; /** How far the back leans: LEAN is flat on the pad. */ lean?: number; /** Hands on the handles (0) or on the levers (1). */ hands?: number; /** Each foot on the floor (0) or on the plate (1). */ feet?: [number, number]; /** Degrees the hips have rolled up off the pad. */ curl?: number; brace?: number }
/** One leg on its way from the floor in front of the seat, up under the plate, to its place on it. */
function legAt(k: Side, s: 1 | -1, d: number, u: number): Leg {
  const on = press.pose(d).leg[k];
  if (u >= 1) return on;
  const from = V(s * 0.15, 0.08, 0.2);
  const via = V(s * 0.15, 0.5, -0.12);
  const ankle = from.multiplyScalar((1 - u) ** 2).addScaledVector(via, 2 * u * (1 - u)).addScaledVector(on.ankle, u * u);
  const turn = u * Math.atan2(-FACE.z, FACE.y);
  const flat = V(0, Math.sin(turn), Math.cos(turn));
  return { ankle, pole: V(s * 0.1, 1, 0.4).lerp(on.pole!, u), toe: flat.add(V(s * 0.2, 0, 0)).normalize(), sole: V(0, Math.cos(turn), -Math.sin(turn)) };
}
function on(o: On): Pose {
  const { d, lock, lean = LEAN, hands = 0, feet = [1, 1], curl = 0, brace } = o;
  const C = chestOf(HIP, lean);
  // The shoulders reach a little toward the levers.
  const girdle: Girdle = [GIRDLE[0], GIRDLE[1] - 0.04 * hands, GIRDLE[2] + 0.01 * hands];
  const arm = both((s) => {
    const hand = GRIP.clone().setX(s * GRIP.x).lerp(lever(s, lock, 0.105), hands).add(V(0, 0.03 * Math.sin(Math.PI * hands), -0.03 * Math.sin(Math.PI * hands)));
    const elbow = elbowOf(shoulderIn(C, s, girdle), hand, V(s, -0.8, -0.3));
    return { hand, elbow, girdle, front: V(0, 0.4, 1), thumb: across(V(0, 1, 0.3).normalize().lerp(leverWay(lock), hands), elbow, hand), over: V(s, 0, 0) };
  });
  const p: Pose = { hip: HIP.clone(), pelvis: lean, chest: lean, head: lean + 6, arm, leg: both((s, k) => legAt(k, s, d, feet[k === 'L' ? 0 : 1])), at: { plate: plateAt(d), catch: V(lock, 0, 0), stops: V(0, 0, 0), sat: V(0, 0, 0) }, ...(brace ? { brace } : {}) };
  if (curl) {
    // The ribs stay down on the pad; the hips roll up toward them.
    const ribs = () => at(pitched(p.hip, p.pelvis), 0, 0.22, -0.01);
    const was = ribs();
    p.pelvis -= curl;
    p.hip.add(was.sub(ribs()));
  }
  return p;
}

// ---- what each step does
const UPRIGHT = -22;
const FLOOR: [number, number] = [0, 0];
const seated = (lean: number): Pose => on({ d: HUNG, lock: 1, lean, feet: FLOOR });
/** One foot and then the other, from the floor to the plate. */
const stepping = (t: number, d: number): Pose => on({ d, lock: d === HUNG ? 1 : 0, feet: [smooth(t / 1.6), smooth((t - 1.8) / 1.6)] });
/** The safety stops slid up the rails into place, the near one and then the far one. */
function settingStops(t: number): Pose {
  const p = seated(UPRIGHT);
  p.at!.stops = V(-0.16 * (1 - smooth((t - 0.5) / 1.1)), -0.16 * (1 - smooth((t - 1.8) / 1.1)), 0);
  return p;
}
/** Up off the catches, the levers turned, hands back to the handles. */
function release(t: number): Pose {
  const [hands, d, lock] = along([[0.2, 0, HUNG, 1], [1, 1, HUNG, 1], [2.2, 1, 0, 1], [3.5, 1, 0, 0], [4.4, 0, 0, 0]], t);
  return on({ d, lock, hands, brace: smooth((t - 0.6) / 0.6) });
}
/** The levers turned back, then down onto the catches. */
function putBack(t: number): Pose {
  const [hands, lock, d] = along([[0.3, 0, 0, 0], [1.1, 1, 0, 0], [2.3, 1, 1, 0], [2.6, 1, 1, 0], [4.1, 1, 1, HUNG], [5, 0, 1, HUNG]], t);
  return on({ d, lock, hands });
}
/** Feet down, then up off the pad. */
const getOut = (t: number): Pose => (t < 3.6 ? stepping(3.4 - t + 0.2, HUNG) : seated(along([[3.7, LEAN], [5.2, UPRIGHT]], t)[0]));
/** Partway up, stuck, down onto the stops, feet off the bottom of the plate. */
const failing = (t: number): Pose => (t < 3.2 ? on({ d: along([[0.1, 1], [1, 0.72], [1.7, 0.72], [3.1, CAUGHT]], t)[0], lock: 0 }) : stepping(3.4 - (t - 3.8), CAUGHT));

const down = (t: number) => along([[0.5, 0], [2.7, 1]], t)[0];
const up = (t: number) => along([[0.5, 1], [2.3, 0]], t)[0];
const curling = (t: number) => { const [d, curl] = along([[0, 0.35, 0], [1.7, 1, 26], [2.9, 1, 26], [3.9, 0.6, 0], [5, 0.9, 0], [7, 0.9, 0]], t); return on({ d, curl, lock: 0 }); };

const once = repSeconds(press);
const SIDE: View = { az: 90, el: 8, dist: 4.2, at: [0, 0.72, -0.14] };
const ANGLE: View = { ...press.view, az: 128, dist: 4.3 };
const CATCHES: View = { az: 118, el: 26, dist: 3.3, at: [0.1, 0.74, 0] };
/** Closer in, with the near catch and its lever both in the picture. */
const WORKING: View = { az: 116, el: 24, dist: 2.8, at: [0.18, 0.77, 0.04] };
const onBoth = (place: (s: number) => Vector3, label: string, dy: number, side: 1 | -1 = 1): Mark[] => [{ dot: place(1), label, side, dy }, { dot: place(-1) }];
/** The near catch. The far one is behind the foot plate from here. */
const onCatch = (lock: number, label: string): Mark => ({ dot: pin(1, lock), label, side: 1, dy: -60 });
/** The hip, the knee and the ankle, seen from the side. */
const legLine = (F: Record<'TL' | 'SL' | 'FL', { o: Vector3 }>): Mark => ({ line: [F.TL.o, F.SL.o, F.FL.o].map((o) => outer(o, 0.22)) });
/** Under the hips and up the back, against the pad. */
const seatLine = (F: Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F']): Mark => ({ line: [at(F.P, 0.17, -0.1, -0.12), at(F.P, 0.17, 0.08, -0.12), at(F.C, 0.17, 0.04, -0.12), at(F.C, 0.17, 0.2, -0.12)] });

export const lesson: Lesson = {
  name: press.name,
  lift: {
    ...press,
    gear(m) {
      const base = machine(m, 0); // no plates, as the lesson says to start
      base.root.remove(base.parts.catches);
      const stop = [1, -1].map((s) => { const b = box(0.05, 0.11, 0.05, m.steel, 0, 0, 0); b.rotation.x = -Math.PI / 4; return { s, b }; });
      const stops = group(...stop.map((x) => x.b));
      const turning = [1, -1].map((s) => ({ s, pin: cyl(0.02, 0.07, m.steel, 'x', 20), arm: strut(m, V(0, 0, 0), V(0, ARM, 0), 0.03), lever: strut(m, V(0, 0, 0), V(0, 0.16, 0), 0.02) }));
      const catches = group(...turning.flatMap((c) => [c.pin, c.arm, c.lever, strut(m, onRail(c.s, HELD - ARM, 0.045, 0.02), onRail(c.s, LEVER, 0.045, 0.02), 0.012)]));
      base.root.add(stops, catches);
      return {
        root: base.root, parts: { ...base.parts, catches, stops },
        move(p, F, eye) {
          base.move(p, F, eye);
          const lock = p.at!.catch.x;
          for (const { s, b } of stop) b.position.copy(onRail(s, LOW + (s > 0 ? p.at!.stops.x : p.at!.stops.y), 0.07));
          for (const { s, pin: end, arm, lever: hand } of turning) {
            end.position.copy(pin(s, lock, -0.01));
            const foot = onRail(s, HELD - ARM, 0.045, -0.04);
            const way = pin(s, lock, -0.04).sub(foot);
            arm.position.copy(foot).addScaledVector(way, 0.5);
            arm.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize());
            hand.position.copy(lever(s, lock, 0.08));
            hand.quaternion.setFromUnitVectors(V(0, 1, 0), leverWay(lock));
          }
        },
      };
    },
  },
  rests: { sled: { held: plateAt(HUNG), stop: plateAt(CAUGHT) } },
  steps: [
    {
      title: 'Learn the catches', text: 'Find both catches and their levers. Check which way locks them, because machines differ.',
      seconds: 5.6, still: 3, view: CATCHES, pose: () => seated(UPRIGHT),
      marks: (_rig, t) => [onCatch(1, 'Catch, each side'), ...(t > 1.4 ? [{ dot: lever(1, 1, 0.13), label: 'Lever', side: 1, dy: 60 } as Mark] : [])],
    },
    {
      title: 'Set the stops', text: 'Start with no plates. Set both safety stops just below your lowest point. Check that both lock.',
      seconds: 5.8, still: 4, view: CATCHES, pose: settingStops,
      marks: (_rig, t) => { const at0 = settingStops(t).at!.stops; return onBoth((s) => onRail(s, LOW + (s > 0 ? at0.x : at0.y), 0.1), t > 3 ? 'Same height, locked' : 'Safety stops', 56); },
    },
    {
      title: 'Lie back', text: 'Rest your head, back and hips on the pads. Hold the handles. Tighten your middle.',
      seconds: 5, still: 4, view: SIDE, pose: (t) => ({ ...seated(along([[0.5, UPRIGHT], [2.4, LEAN]], t)[0]), brace: smooth((t - 3) / 1) }),
      marks: (rig, t) => (t > 2.4 ? [seatLine(rig.F)] : []),
    },
    {
      title: 'Feet on the plate', text: 'Put one foot up, then the other. Place them flat near the middle, shoulder width apart.',
      seconds: 5.4, still: 4.6, view: { ...SIDE, az: 112, el: 14 }, then: { view: { az: 168, el: 34, dist: 3, at: [0, 0.86, 0.1] }, from: 3 }, pose: (t) => stepping(t - 0.3, HUNG),
    },
    {
      title: 'Take the weight', text: 'Press the sled up off the catches. Turn both levers to release them. Then hold the handles.',
      seconds: 6.8, still: 2.9, view: WORKING, pose: release,
      marks: (_rig, t) => (t > 0.9 && t < 2.1 ? [{ arrow: [V(0, 1.18, 0.36), V(0, 1.18, 0.36).addScaledVector(UP, 0.16)] }] : t > 2.3 && t < 4.6 ? [onCatch(release(t).at!.catch.x, t > 3.4 ? 'Both released' : 'Release both')] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take about two seconds, with your knees in line with your toes.',
      seconds: 5, still: 1.8, view: { ...ANGLE, az: 150 }, pose: (t) => on({ d: down(t), lock: 0, brace: 1 }),
    },
    {
      title: 'How deep', text: 'Stop before your heels or hips lift. A right angle at your knees is plenty to start.',
      seconds: 6.8, still: 4, view: { ...SIDE, dist: 3.1, at: [0, 0.66, -0.1] }, pose: () => on({ d: 1, lock: 0, brace: 1 }),
      marks: (rig, t) => [legLine(rig.F), ...(t > 1.6 ? [{ dot: rig.F.FL.o.clone().add(V(0.05, -0.04, 0.03)), label: 'Heels down', side: 1, dy: -40 } as Mark, { dot: at(rig.F.P, 0.17, -0.06, -0.1), label: 'Hips on the pad', side: 1, dy: 44 } as Mark, { dot: onRail(1, LOW, 0.12), label: 'Stop, just below', side: -1, dy: 60 } as Mark] : [])],
    },
    {
      title: 'Hips curling up', text: 'Too deep, and your hips roll off the pad. That bends your lower back under the weight.',
      seconds: 7, still: 6.4, view: { ...SIDE, dist: 3, at: [0, 0.6, -0.16] }, pose: curling,
      badge: (t) => (t > 0.4 && t < 2.9 ? 'Mistake' : t > 4 ? 'Correct' : null), marks: (rig) => [seatLine(rig.F)],
    },
    {
      title: 'Press', text: 'Breathe out. Press through your whole feet. Stop before your knees lock, and never snap them straight.',
      seconds: 5.2, still: 3.4, view: SIDE, pose: (t) => on({ d: up(t), lock: 0 }),
      marks: (rig, t) => (t > 0.3 && t < 2.2 ? [{ arrow: [V(0.2, 0, 0), UP.clone().multiplyScalar(0.18).setX(0.2)].map((v) => v.add(plateAt(up(t)))) as [Vector3, Vector3] }] : t > 2.3 ? [legLine(rig.F)] : []),
    },
    {
      title: 'Lock it', text: 'After your last rep, lock both catches. Lower the sled slowly onto them. Check that both sides hold.',
      seconds: 6.6, still: 4.6, view: WORKING, pose: putBack,
      marks: (_rig, t) => (t > 1.2 ? [onCatch(putBack(t).at!.catch.x, t > 4 ? 'Both holding' : 'Lock both'), ...(t > 4 ? [{ dot: pin(-1, 1) }] : [])] : []),
    },
    {
      title: 'Get out', text: 'Only then take your feet off, one at a time. Sit up, then step out to the side.',
      seconds: 5.8, still: 2, view: { ...SIDE, az: 112, el: 14 }, pose: getOut,
    },
    {
      title: 'If you get stuck', text: 'Lower slowly onto both safety stops. Once they hold, take your feet off. If you can’t get out, call for help.',
      seconds: 7.4, still: 3.4, view: { ...SIDE, az: 104, el: 14 }, pose: failing,
      badge: (t) => (t > 0.8 && t < 1.9 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 2.9 && t < 5 ? onBoth((s) => onRail(s, LOW + 0.03, 0.1), 'On the stops', 56) : []),
    },
    {
      title: 'Your turn', text: 'Start light and go slowly. Stop if you feel pain in your knees or back.',
      seconds: once + 1.4, still: 1.8, view: press.view, pose: (t) => on({ d: t < once ? momentAt(press, t).depth : 0, lock: 0 }),
      caption: (t) => { if (t >= once) return 'Finished? Lock both catches'; const i = momentAt(press, t).phase; const p = press.phases[press.phases[i].caption === 'Hold' ? i - 1 : i]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
