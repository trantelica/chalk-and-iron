import { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, pitched, rad, type Arm, type Frames, type Pose, type Side } from '../figure';
import { clipOn, goingRound, handleAt, otherSide, otherView, handleStation, hangingHandle, picking, pinAt, walked, type FootMoves, type HandleStation } from '../handle-station';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, flow } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as chop } from '../lifts/cable-woodchop';
import { CLIPPED } from '../rope-station';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const STATION: HandleStation = { pulley: V(1.22, 2.02, 0.95), wound: 0.12, peg: V(1.35, 1.45, 1.22), column: V(1.35, 0, 0.95) };
const HANG = handleAt(STATION);
/** How far each hand is from the middle of the grip. */
const HALF = 0.046;
const GIRDLE: [number, number, number] = [-0.01, 0, 0.02];

/** A body with both hands on the handle, or on their way to it: where the hips and feet are, how it leans and turns, and where the handle is. */
interface Chop { hip: Vector3; lean: number; turn: [number, number, number]; neck: number; leg: Pose['leg']; mid: Vector3; grip: Vector3 }
const ofRep = (d: number): Chop => { const p = chop.pose(d); const mid = p.at!.handle; return { hip: p.hip, lean: p.chest, turn: p.turn!, neck: p.head, leg: p.leg, mid, grip: p.at!['handle top'].clone().sub(mid).normalize() }; };
const chestIn = (b: Chop) => pitched(at(pitched(b.hip, b.lean * 0.8, b.turn[0]), 0, 0.22, -0.01), b.lean, b.turn[1]);
/** `off` is how far the hands are from it, 0 holding it to 1 down at the sides. */
function posed(b: Chop, off = 0): Pose {
  const C = chestIn(b);
  const out = b.mid.clone().sub(at(C, 0, 0.245, 0.01)).normalize();
  const arm = both((s): Arm => {
    const on = b.mid.clone().addScaledVector(b.grip, s * HALF);
    const pole = C.x.clone().multiplyScalar(s * 0.9).add(V(0, -1, 0));
    const over = C.x.clone().multiplyScalar(s);
    if (off <= 0) return { hand: on, pole, girdle: GIRDLE, front: out.clone(), thumb: b.grip.clone(), over };
    // Open, a little to its own side of the handle, then in front of the body, then hanging.
    const P = pitched(b.hip, 0, b.turn[1]);
    const beside = on.clone().addScaledVector(C.x, s * 0.06).add(V(0, -0.03, 0)).addScaledVector(C.z, -0.03);
    const n = flow([[0, [...on.toArray(), 0]], [0.12, [...on.toArray(), 1]], [0.3, [...beside.toArray(), 1]], [0.66, [...at(P, s * 0.24, 0.27, 0.34).toArray(), 0.8]], [1, [...at(P, s * 0.3, -0.12, 0.05).toArray(), 0.5]]], off);
    const w = smooth((off - 0.25) / 0.6);
    return { hand: V(n[0], n[1], n[2]), pole: pole.lerp(at({ ...P, o: V(0, 0, 0) }, s * 0.4, 0, -1), w), girdle: [GIRDLE[0] * (1 - w), 0, GIRDLE[2] * (1 - w)], front: out.clone().lerp(P.z, w), thumb: b.grip.clone().lerp(P.z, w).normalize(), over, loose: n[3] };
  });
  const p: Pose = { hip: b.hip.clone(), pelvis: b.lean * 0.8, chest: b.lean, head: b.neck, turn: b.turn, arm, leg: b.leg, at: { rack: V(0, 0, 0) } };
  if (off > 0.12) return hangingHandle(STATION, p);
  p.at = { ...p.at, handle: b.mid.clone(), 'handle top': b.mid.clone().addScaledVector(b.grip, 0.1) };
  return p;
}
const rep = (d: number): Pose => { const p = posed(ofRep(d)); delete p.at!.rack; return p; };

// ---- facing the handle from beside the machine; then back to where the rep starts, turning the hips to the front
const FACES = 50;
const SET = ofRep(0);
const along50 = V(Math.sin(rad(FACES)), 0, Math.cos(rad(FACES)));
const left50 = V(Math.cos(rad(FACES)), 0, -Math.sin(rad(FACES)));
/** Where the feet are while the hands reach up. */
const NEAR = HANG.clone().setY(0).addScaledVector(along50, -0.39);
const place = (s: number): [number, number, number] => { const q = NEAR.clone().addScaledVector(left50, s * 0.115); return [q.x, q.z, FACES + s * 8]; };
const FROM: Record<Side, [number, number, number]> = { L: place(1), R: place(-1) };
const END = { L: SET.leg.L.ankle, R: SET.leg.R.ankle };
const between = (k: Side, u: number, out: number): [number, number, number] => [lerp(FROM[k][0], END[k].x, u), lerp(FROM[k][1], END[k].z, u), out];
const MOVES: FootMoves = {
  R: [[0.2, 0.8, ...between('R', 0.36, 20)], [1.35, 1.9, ...between('R', 0.7, 0)], [2.45, 3, ...between('R', 1, -15)]],
  L: [[0.8, 1.35, ...between('L', 0.36, 44)], [1.9, 2.45, ...between('L', 0.7, 28)], [3, 3.55, ...between('L', 1, 15)]],
};
const AWAY = 4.6;
/** The handle and its grip as seen from between the shoulders, so that the arms never have to stretch. */
const fromChest = (b: Chop) => [...b.mid.clone().sub(at(chestIn(b), 0, 0.245, 0.01)).toArray(), ...b.grip.toArray()];
function near(t: number): Chop {
  const w = walked(FROM, MOVES, t);
  const u = smooth(part(t, 0.2, 3.6));
  const set = smooth(part(t, 3.5, AWAY));
  const hip = w.hip.clone().lerp(SET.hip, set);
  for (const [k] of SIDES) w.leg[k].pole!.lerp(SET.leg[k].pole!, set);
  const b: Chop = { hip, lean: lerp(0, SET.lean, u), turn: [lerp(FACES, SET.turn[0], u), lerp(FACES, SET.turn[1], u), lerp(FACES, SET.turn[2], u)], neck: lerp(-12, SET.neck, u), leg: w.leg, mid: HANG.clone(), grip: V(0, 0, -1) };
  if (t <= 0.2) return b;
  const n = flow([[0, fromChest(near(0))], [1, fromChest(SET)]], part(t, 0.2, 3.6));
  b.mid = at(chestIn(b), 0, 0.245, 0.01).add(V(n[0], n[1], n[2]));
  b.grip = V(n[3], n[4], n[5]).normalize();
  return b;
}
const taking = (t: number): Pose => posed(near(0), 1 - part(t, 0.3, 2.9));
const stepping = (t: number): Pose => (t >= AWAY ? rep(0) : posed(near(t)));

// ---- what each step plays
const chopping = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const returning = (t: number) => rep(along([[0.4, 1], [2.7, 0]], t)[0]);
/** The arms come down while the chest stays where it was; then a clean rep. */
function armsOnly(t: number): Pose {
  const [u, d] = along([[0.2, 0, 0], [1.8, 1, 0], [2.5, 1, 0], [3.9, 0, 0], [4.3, 0, 0], [5.8, 0, 1], [6.3, 0, 1], [8.1, 0, 0]], t);
  if (!u) return rep(d);
  const b = ofRep(0);
  b.turn = [lerp(b.turn[0], 4, u), lerp(b.turn[1], 12, u), lerp(b.turn[2], 0, u)];
  b.lean = lerp(b.lean, 8, u);
  const from = fromChest(ofRep(0));
  // Down across the front with the elbows bending.
  const n = flow([[0, from], [0.5, [0.16, -0.02, 0.42, 0, 1, 0.1]], [1, [-0.09, -0.4, 0.3, 0.05, 0.75, 0.6]]], u);
  b.mid = at(chestIn(b), 0, 0.245, 0.01).add(V(n[0], n[1], n[2]));
  b.grip = V(n[3], n[4], n[5]).normalize();
  const p = posed(b);
  delete p.at!.rack;
  return p;
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.45], [2, 0.4], [3.8, 0]], t)[0]);
const LOOK = 0.4;
const STANDS = LOOK + AWAY - 0.2;
const LEFT_GO = STANDS + 0.4 + 2.6 / 1.1;
/** Empty-handed, past the handle to its other side. */
const [MX, MZ] = [NEAR.x, 2 * STATION.pulley.z - NEAR.z];
const ROUND: FootMoves = {
  R: [[0.1, 0.5, 0.82, 1.1, 84], [1, 1.4, MX + left50.x * 0.115, MZ - left50.z * 0.115, 180 - FACES - 8]],
  L: [[0.55, 0.95, 0.8, 0.9, 92], [1.45, 1.9, MX - left50.x * 0.115, MZ + left50.z * 0.115, 180 - FACES + 8]],
};
function putBack(t: number): Pose {
  if (t < STANDS) return stepping(AWAY - Math.max(0, t - LOOK));
  if (t < LEFT_GO) return taking(2.9 - Math.max(0, t - STANDS - 0.4) * 1.1);
  return goingRound(STATION, FROM, ROUND, [[0.1, FACES], [1.9, 180 - FACES]], t - LEFT_GO, { head: -12 }, { hand: V(0.3, -0.12, 0.05) });
}

const once = repSeconds(chop);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...chop.view };
const ROOM: View = { az: 335, el: 9, dist: 5.4, at: [0.5, 1.06, 0.35] };
const FRONT: View = { az: 350, el: 8, dist: 4.6, at: [0.15, 1, 0.1] };
const ABOVE: View = { az: 330, el: 34, dist: 4.6, at: [0.15, 1, 0.15] };
/** Which way the chest and the hips face, from above. */
const facing = (F: Frames): Mark[] => [[at(F.C, 0, 0.1, 0.15), F.C.z], [at(F.P, 0, 0.02, 0.14), F.P.z]].map(([o, z]) => ({ arrow: [o.clone(), o.clone().addScaledVector(new Vector3(z.x, 0, z.z).normalize(), 0.3)] }));
const way = (t: number, f: (t: number) => Pose, ahead = 0.28): Mark => ({ arrow: [f(t).at!.handle.clone(), f(t + ahead).at!.handle.clone()] });

export const lesson: Lesson = {
  name: chop.name,
  lift: { ...chop, gear: (m) => handleStation(m, STATION, 2.2) },
  rests: { wide: STATION },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5, still: 4.4, view: { az: -28, el: 14, dist: 2.5, at: [1.15, 0.66, 0.9] }, pose: (t) => picking(STATION, t),
      marks: (_rig, t) => (t > 3.1 ? [{ dot: pinAt(STATION).add(V(-0.03, 0, 0.02)), label: 'All the way in', side: 1, dy: -100 }] : []),
    },
    {
      title: 'Clip on a handle', text: 'Use a high pulley. Check the cable and handle for damage. Clip it on, check it’s closed, then tug gently.',
      seconds: 6.5, still: 2.2, view: { az: -14, el: 2, dist: 1.6, at: [1.12, 1.82, 0.95] }, then: { view: { ...ROOM, az: ROOM.az - 360 }, from: 4.4 }, pose: (t) => clipOn(STATION, t, -6, 0.055),
      marks: (_rig, t) => (t < 1.1 ? [{ dot: STATION.pulley.clone(), label: 'High pulley', side: -1, dy: -40 }] : t > CLIPPED && t < 2.9 ? [{ dot: V(STATION.pulley.x, STATION.pulley.y - STATION.wound + 0.03, STATION.pulley.z), label: 'Clip closed', side: -1, dy: -20 }] : []),
    },
    {
      title: 'Take the handle', text: 'Face the handle and reach up. Hold it with both hands, one next to the other, thumbs around.',
      seconds: 5.6, still: 4.4, view: ROOM, then: { view: { az: 318, el: 10, dist: 2.3, at: [1.02, 1.58, 0.75] }, from: 1 }, pose: taking,
      marks: (rig, t) => (t > 3.4 ? [{ dot: rig.F.WR.o.clone(), label: 'Both hands', side: -1, dy: -50 }] : []),
    },
    {
      title: 'Step away', text: 'Keep hold and step away until the weights lift. End side-on to the machine, feet wider than your shoulders.',
      seconds: 6.8, still: 5.6, view: ROOM, pose: stepping,
      marks: (_rig, t) => (t > 4.4 ? SIDES.map(([k, s]): Mark => ({ dot: V(s * 0.25, 0.04, 0.06), ...(k === 'L' ? { label: 'Wider than shoulders', side: 1, dy: 34 } : {}) })) : []),
    },
    {
      title: 'Get set', text: 'Start with your chest turned toward your hands. Arms long, knees soft, middle tight.',
      seconds: 5, still: 3, view: FRONT, pose: (t) => ({ ...rep(0), brace: smooth((t - 0.8) / 1) }),
      marks: (rig, t) => (t > 0.5 ? [{ line: [rig.F.UL.o.clone(), rig.F.AL.o.clone(), rig.F.WL.o.clone()] }, { dot: rig.F.AL.o.clone(), label: 'Arms long', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Chop down', text: 'Breathe out. Turn your hips and chest together as you bring the handle down across your body.',
      seconds: 5.2, still: 1.3, view: ANGLE, pose: chopping, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.4 && t < 1.8 ? [way(t, chopping)] : t > 2.8 ? [{ dot: at(rig.F.P, -0.13, 0.12, 0.06), label: 'Waist', side: -1, dy: 50 }] : []),
    },
    {
      title: 'Check the finish', text: 'Hands outside your far hip, elbows a little bent. Hips and chest both turned. Knees over your toes.',
      seconds: 6.2, still: 3, view: { ...ABOVE, az: 340 }, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig, t) => (t < 3.2 ? [{ dot: rep(1).at!.handle.clone(), label: 'Outside your hip', side: -1, dy: 60 }, ...facing(rig.F)] : SIDES.flatMap(([k]): Mark[] => { const [knee, foot] = [rig.F[`S${k}`].o, rig.F[`F${k}`]]; return [{ line: [knee.clone(), at(foot, 0, -0.06, 0.16)] }, { dot: knee.clone(), ...(k === 'L' ? { label: 'Over your toes', side: 1 as const, dy: -50 } : {}) }]; })),
    },
    {
      title: 'Return', text: 'Breathe in. Take two seconds to turn back the same way, until your hands are up again.',
      seconds: 5.2, still: 1.6, view: ANGLE, pose: returning,
      marks: (_rig, t) => (t > 0.5 && t < 2.3 ? [way(t, returning)] : []),
    },
    {
      title: 'Using only your arms', text: 'Don’t pull with your arms while your chest stays still. Turn your hips and chest with your hands.',
      seconds: 8.3, still: 2.1, view: ABOVE, pose: armsOnly,
      badge: (t) => (t < 3.8 ? 'Mistake' : t > 4.1 ? 'Correct' : null),
      marks: (rig, t) => (t > 1.4 && t < 3 || t > 5.4 && t < 6.8 ? facing(rig.F) : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Keep hold and turn back slowly the way you came. Use less weight next time.',
      seconds: 5.2, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Step to the machine and let the weights rest before you let go. Then turn around for the other side.',
      seconds: LEFT_GO + 2, still: STANDS + 0.3, view: ROOM, pose: putBack,
      marks: (_rig, t) => (t > STANDS && t < STANDS + 1.4 ? [{ dot: V(pinAt(STATION).x, 0.5, 1.04), label: 'Weights down', side: -1, dy: 120 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps each side. Stop if you feel pain, above all in your back.',
      seconds: once * 2 + 1.5, still: 2.3, view: otherView(STATION, ANGLE), pose: (t) => otherSide(STATION, t < once * 2 ? rep(momentAt(chop, t % once).depth) : stepping(AWAY - (t - once * 2))),
      caption: (t) => { if (t >= once * 2) return 'Finished? Step in, weights down, then let go'; const p = chop.phases[momentAt(chop, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
