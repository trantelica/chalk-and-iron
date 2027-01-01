import { SIDES, V, at, both, lerp, rad, type Arm, type Frames, type Pose, type Side } from '../figure';
import { clipOn, goingRound, handleAt, otherSide, otherView, handleStation, hangingHandle, picking, pinAt, setting, walked, type FootMoves, type HandleStation } from '../handle-station';
import { arriving, type Hold } from '../leg-machine';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as press } from '../lifts/cable-pallof-press';
import { CLIPPED, KNOB, LOCKED, settingPulley } from '../rope-station';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const STATION: HandleStation = { pulley: V(1.17, 1.21, 0.36), wound: 0.12, peg: V(1.3, 1.5, 0.63), column: V(1.3, 0, 0.36) };
const HANG = handleAt(STATION);
/** How far each hand is from the middle of the grip. */
const HALF = 0.046;
/** The handle where the left hand has it, or both do. */
function held(p: Pose, one = false): Pose {
  const a = p.arm.L;
  const up = a.thumb!.clone().normalize();
  const handle = a.hand.clone().addScaledVector(up, -HALF);
  p.at = { handle, 'handle top': handle.clone().addScaledVector(up, 0.1), ...(p.at?.rack ? { rack: p.at.rack } : {}), ...(one ? { one: a.hand.clone() } : {}) };
  return p;
}
/** The demo's rep. `turn` lets the cable swing the chest and the hands toward the machine. */
export function rep(d: number, turn = 0): Pose {
  const p = press.pose(d);
  for (const [k, s] of SIDES) { p.arm[k].pole = V(s * 0.8, lerp(-0.25, -1, d), -0.35); p.arm[k].elbow = undefined; }
  if (turn) {
    p.turn = [turn * 0.35, turn, turn * 0.6];
    const Y = V(0, 1, 0);
    for (const [k] of SIDES) { const a = p.arm[k]; for (const v of [a.hand, a.pole!, a.front!, a.over!]) v.applyAxisAngle(Y, rad(turn)); }
  }
  return held(p);
}

// ---- side-on beside the pulley: the left hand takes the handle and brings it to the chest, where the right one joins it
const TOP = settingPulley(STATION, 0).at!.raised;
const SET = press.pose(0);
/** Where the lifter stands to reach the handle. */
const [NEAR_X, NEAR_Z] = [0.86, 0.05];
const holdOf = (k: Side): Hold => { const a = rep(0).arm[k]; return { hand: a.hand.clone().sub(SET.hip).setX(0), pole: k === 'L' ? a.pole! : V(0.8, a.pole!.y, a.pole!.z), thumb: V(0, 1, 0), over: V(1, 0, 0) }; };
const CHEST: Record<Side, Hold> = { L: holdOf('L'), R: holdOf('R') };
/** A place in the room, as seen from the hips of someone standing at the pulley. */
const seen = (x: number, y: number, z: number) => V(x - NEAR_X, y - 0.878, z - NEAR_Z + 0.012);
const SIDE_HOLD: Hold = { hand: V(0.29, -0.12, 0.06), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) };
const ON: Hold = { hand: seen(HANG.x, HANG.y, HANG.z + HALF), pole: V(0.5, 0, -1), thumb: V(0, 0, 1), over: V(0.5, 1, 0) };
const OVER: Hold = { hand: seen(0.95, 1.03, 0.35), pole: V(0.8, -0.3, -0.6), thumb: V(0, 0.75, 0.66), over: V(1, 0.3, 0) };
const BESIDE: Hold = { ...CHEST.R, hand: CHEST.R.hand.clone().setX(0.07) };
type Way = [second: number, hold: Hold, loose: number][];
const LEFT: Way = [[0.3, SIDE_HOLD, 0.5], [1.15, { ...ON, hand: ON.hand.clone().add(V(-0.03, 0.05, -0.01)) }, 1], [1.4, ON, 1], [1.65, ON, 0], [1.75, ON, 0], [2.3, OVER, 0], [3, CHEST.L, 0]];
const RIGHT: Way = [[1.9, SIDE_HOLD, 0.5], [3, { ...BESIDE, hand: BESIDE.hand.clone().add(V(0.03, 0, -0.02)) }, 1], [3.3, { ...CHEST.R, hand: CHEST.R.hand.clone().setX(0.02) }, 1], [3.6, CHEST.R, 0]];
const [HAS, BOTH] = [1.65, 3.6];
const GIRDLE: Arm['girdle'] = [0, -0.01, 0];
const FROM: Record<Side, [number, number, number]> = { L: [NEAR_X + 0.115, NEAR_Z - 0.03, 12], R: [NEAR_X - 0.115, NEAR_Z - 0.03, -12] };
/** Three steps to the side, the right foot first each time. */
const MOVES: FootMoves = {
  R: [[0.2, 0.75, 0.43, 0.01, -12], [1.25, 1.75, 0.13, 0, -12], [2.25, 2.75, -0.17, -0.03, -12]],
  L: [[0.75, 1.25, 0.69, 0.01, 12], [1.75, 2.25, 0.4, 0, 12], [2.75, 3.25, 0.17, -0.03, 12]],
};
const AWAY = 4;
function stood(t: number): Omit<Pose, 'arm'> {
  const b = walked(FROM, MOVES, t);
  // Into the very place the rep starts from.
  const w = smooth(part(t, 3, AWAY));
  b.hip.y = lerp(b.hip.y, SET.hip.y, w); b.hip.z = lerp(b.hip.z, SET.hip.z, w);
  for (const [k] of SIDES) b.leg[k].pole!.lerp(SET.leg[k].pole!, w);
  return { ...b, pelvis: SET.pelvis, chest: SET.chest, head: 0 };
}
function taking(t: number): Pose {
  const b = stood(0);
  const arm = { L: arriving(LEFT, t, 1, GIRDLE), R: arriving(RIGHT, t, -1, GIRDLE) };
  for (const [k] of SIDES) arm[k].hand.add(b.hip);
  const p: Pose = { ...b, arm };
  return t < HAS ? hangingHandle(STATION, p) : held(p, t < BOTH);
}
function stepping(t: number): Pose {
  if (t >= AWAY) return rep(0);
  const b = stood(t);
  return held({ ...b, arm: both((s, k) => { const a = arriving([[0, CHEST[k], 0], [1, CHEST[k], 0]], 0, s, GIRDLE); a.hand.add(b.hip); return a; }) });
}

// ---- what each step plays
const pressing = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const returning = (t: number) => rep(along([[0.4, 1], [2.5, 0]], t)[0]);
function turning(t: number): Pose {
  const [d, turn] = along([[0.2, 0, 0], [1.6, 1, 0], [2.3, 1, 30], [2.9, 1, 30], [4.1, 0, 0], [4.4, 0, 0], [5.8, 1, 0], [6.4, 1, 0], [8.4, 0, 0]], t);
  return rep(d, turn);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.55], [2.1, 0.36], [3.9, 0]], t)[0]);
const LOOK = 0.4;
const STANDS = LOOK + AWAY;
/** Empty-handed, round the handle to its other side, turning to face the other way. */
const ROUND: FootMoves = {
  R: [[0.1, 0.65, 0.64, 0.47, 80], [1.2, 1.75, NEAR_X + 0.115, 2 * STATION.pulley.z - NEAR_Z + 0.03, 168]],
  L: [[0.65, 1.2, 0.64, 0.24, 100], [1.75, 2.3, NEAR_X - 0.115, 2 * STATION.pulley.z - NEAR_Z + 0.03, 192]],
};
const LEFT_GO = STANDS + (BOTH + 0.1) / 1.15;
function putBack(t: number): Pose {
  if (t < STANDS) return stepping(AWAY - Math.max(0, t - LOOK));
  if (t < LEFT_GO) return taking(BOTH + 0.1 - (t - STANDS) * 1.15);
  return goingRound(STATION, FROM, ROUND, [[0.1, 0], [1.2, 90], [2.3, 180]], t - LEFT_GO, { pelvis: SET.pelvis, chest: SET.chest }, {}, GIRDLE as [number, number, number]);
}
/** When the weights rest again, with the left hand still on the handle. */
const RESTS = STANDS + (BOTH + 0.1 - HAS) / 1.15;

/** The practice reps hold for longer than the demo's and come back in two seconds. */
export const practice = { ...press, phases: press.phases.map((p, i) => ({ ...p, seconds: [0.5, 1.5, 1.6, 2][i] })) };
const once = repSeconds(practice);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...press.view };
const FRONT: View = { az: 0, el: 8, dist: 4.2, at: [0.28, 1, 0] };
const ROOM: View = { az: 340, el: 10, dist: 4.8, at: [0.5, 0.98, 0.1] };
const AT_PULLEY: View = { az: -40, el: 9, dist: 2.3, at: [1.02, 1.3, 0.36] };
const KNOB_AT = STATION.pulley.clone().add(V(KNOB.z, 0, -KNOB.x));
/** Straight ahead from the chest. */
const ahead = (F: Frames): Mark => { const o = at(F.C, 0, 0.1, 0.14); return { arrow: [o, o.clone().addScaledVector(F.C.z, 0.42)] }; };
const level = (F: Frames): Mark[] => [{ line: [at(F.C, 0.2, 0.26, 0.05), at(F.C, -0.2, 0.26, 0.05)] }, { line: [at(F.P, 0.17, 0.05, 0.1), at(F.P, -0.17, 0.05, 0.1)] }];

export const lesson: Lesson = {
  name: press.name,
  lift: { ...press, gear: (m) => handleStation(m, STATION, 2.1, true) },
  rests: { wide: STATION },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5, still: 4.4, view: { az: -28, el: 14, dist: 2.5, at: [1.1, 0.66, 0.3] }, pose: (t) => picking(STATION, t, TOP),
      marks: (_rig, t) => (t > 3.1 ? [{ dot: pinAt(STATION).add(V(-0.03, 0, 0.02)), label: 'All the way in', side: 1, dy: -100 }] : []),
    },
    {
      title: 'Set the pulley', text: 'Pull the knob and slide the pulley to chest height. Let it lock, then tug to check.',
      seconds: 5.5, still: 4.3, view: AT_PULLEY, pose: (t) => setting(STATION, t),
      marks: (rig, t) => (t < 1 ? [{ dot: KNOB_AT.clone().add(TOP), label: 'Pull the knob', side: 1, dy: -70 }]
        : t > 1.2 && t < 2.8 ? [{ arrow: [KNOB_AT.clone().add(V(-0.05, 0.25, 0.08)), KNOB_AT.clone().add(V(-0.05, 0.1, 0.08))] }]
          : t > LOCKED ? [{ dot: KNOB_AT.clone(), label: 'Locked', side: 1, dy: 60 }, { arrow: [KNOB_AT.clone().add(V(-0.05, 0.02, 0.08)), KNOB_AT.clone().add(V(-0.05, 0.17, 0.08))] }, { line: [at(rig.F.C, -0.1, 0.1, 0.1), STATION.pulley.clone()], dash: true }] : []),
    },
    {
      title: 'Clip on a handle', text: 'Check the cable and handle for damage. Clip the handle on, check it’s closed, then tug gently.',
      seconds: 5.4, still: 2.2, view: { az: -14, el: 5, dist: 1.6, at: [1.07, 1.06, 0.36] }, pose: (t) => clipOn(STATION, t),
      marks: (_rig, t) => (t > CLIPPED && t < 2.9 ? [{ dot: V(STATION.pulley.x, STATION.pulley.y - STATION.wound + 0.03, STATION.pulley.z), label: 'Clip closed', side: 1, dy: 110 }] : []),
    },
    {
      title: 'Take the handle', text: 'Stand sideways to the machine. Hold the handle at the middle of your chest, one hand above the other.',
      seconds: 6, still: 5, view: ROOM, then: { view: { az: 325, el: 12, dist: 2.3, at: [0.88, 1.16, 0.2] }, from: 1 }, pose: taking,
      marks: (_rig, t) => (t > 4 ? [{ dot: taking(t).at!.handle.clone(), label: 'Mid-chest', side: 1, dy: -110 }] : []),
    },
    {
      title: 'Step away', text: 'Keep hold and take small steps sideways. Feet a little wider than your hips, knees soft.',
      seconds: 5.4, still: 5, view: ROOM, pose: stepping,
      marks: (_rig, t) => (t > 3.5 ? SIDES.map(([k, s]): Mark => ({ dot: V(s * 0.17, 0.04, 0.06), ...(k === 'L' ? { label: 'Wider than hips', side: 1, dy: 30 } : {}) })) : []),
    },
    {
      title: 'Get set', text: 'Face straight ahead, hips and shoulders level. Tighten your middle and squeeze your glutes.',
      seconds: 5, still: 3, view: FRONT, pose: (t) => ({ ...rep(0), brace: smooth((t - 0.8) / 1) }),
      marks: (rig, t) => (t > 0.5 ? level(rig.F) : []),
    },
    {
      title: 'Press out', text: 'Breathe out. Press straight out until your arms are nearly straight. Don’t let the cable turn you.',
      seconds: 5.2, still: 4, view: ANGLE, pose: pressing, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => { const h = pressing(t).at!.handle; return t > 0.5 && t < 2 ? [{ arrow: [h.clone(), h.clone().add(V(0, 0, 0.2))] }] : t > 2.9 ? [{ line: [at(rig.F.C, 0, 0.1, 0.12), h.clone()], dash: true }, { dot: h.clone(), label: 'Straight ahead', side: 1, dy: 60 }] : []; },
    },
    {
      title: 'Return', text: 'Breathe in. Take two seconds to bring the handle back to your chest. Stay facing ahead.',
      seconds: 5, still: 3.4, view: ANGLE, pose: returning,
      marks: (_rig, t) => { const h = returning(t).at!.handle; return t > 0.5 && t < 2.3 ? [{ arrow: [h.clone(), h.clone().add(V(0, 0, -0.17))] }] : []; },
    },
    {
      title: 'Letting it turn you', text: 'Don’t let the cable turn your chest or pull your hands across. If it does, use less weight.',
      seconds: 8.6, still: 2.6, view: { az: 335, el: 34, dist: 3.9, at: [0.15, 1.02, 0.15] }, pose: turning,
      badge: (t) => (t > 1.2 && t < 4 ? 'Mistake' : t > 4.2 ? 'Correct' : null),
      marks: (rig, t) => (t > 1.4 && t < 3.4 || t > 5.6 && t < 6.8 ? [ahead(rig.F)] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t hold it straight? Bring the handle back to your chest slowly. Use less weight next time.',
      seconds: 5.2, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Step to the machine and let the weights rest before you let go. Then turn around for the other side.',
      seconds: LEFT_GO + 2.5, still: RESTS, view: ROOM, pose: putBack,
      marks: (_rig, t) => (t > RESTS - 0.1 && t < RESTS + 1.2 ? [{ dot: V(pinAt(STATION).x, 0.5, 0.45), label: 'Weights down', side: -1, dy: 100 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps each side. Stop if you feel pain.',
      seconds: once * 2 + 0.8, still: 2.4, view: otherView(STATION, ANGLE), pose: (t) => otherSide(STATION, rep(t < once * 2 ? momentAt(practice, t % once).depth : 0)),
      caption: (t) => { if (t >= once * 2) return 'Finished? Weights down, then let go'; const p = practice.phases[momentAt(practice, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
