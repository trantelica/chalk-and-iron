import { V, chestOf, lerp, toeDir, type Arm, type Leg, type Pose, type Side } from '../figure';
import { aim, column, handle } from '../cables';
import { group, type Gear, type Materials } from '../gear';
import { armBy, curling, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const HIP = V(0, 0.885, 0);
export const LEAN = 5;
const GIRDLE: Girdle = [0, -0.01, -0.012];
/** The left foot a step ahead of the right. */
export const FEET: Record<Side, Leg> = { L: { ankle: V(0.11, 0.08, 0.19), pole: V(0.1, 0, 1), toe: toeDir(1, 8) }, R: { ankle: V(-0.13, 0.08, -0.17), pole: V(-0.14, 0, 1), toe: toeDir(-1, 12) } };
/** The column behind the right arm. */
export const COLUMN = V(-0.275, 0, -1.36);
export const PULLEY_Y = 0.22;

/** An arm hanging beside the body with its hand open. */
export function resting(s: number, C: ReturnType<typeof chestOf>): Arm {
  const sh = shoulderIn(C, s, [0, -0.01, 0]);
  const down = V(s * 0.13, -1, 0.05).normalize();
  return { hand: sh.addScaledVector(down, 0.543), pole: V(s * 0.4, 0, -1), girdle: [0, -0.01, 0], front: V(0, 0, 1), flat: true, open: { fingers: down, back: V(s, 0.13, 0).normalize() } };
}
/** The right arm curling behind the body. `swing` brings the upper arm forward and `over` leans the body, for the lesson's mistake. */
export function bayesian(d: number, swing = 0, over = 0): Pose {
  const lean = LEAN + over;
  const C = chestOf(HIP, lean);
  const o = { forward: lerp(-23, -18, d) + swing, out: 11, elbow: lerp(168, 56, d), handOut: lerp(13, 9, d) };
  const { elbow, hand } = armBy(shoulderIn(C, -1, GIRDLE), -1, o);
  return {
    hip: HIP.clone(), pelvis: lean, chest: lean, head: lean * 0.5, at: { handle: hand.clone() },
    leg: { L: { ...FEET.L, ankle: FEET.L.ankle.clone() }, R: { ...FEET.R, ankle: FEET.R.ankle.clone() } },
    arm: { L: resting(1, C), R: { elbow, hand, girdle: GIRDLE, front: V(0, 0, 1), thumb: V(-1, 0, 0), over: curling(o).negate() } },
  };
}

export const lift: Lift = {
  name: 'Cable Bayesian Curl',
  title: 'Cable Bayesian curl',
  main: ['biceps'],
  help: ['forearms'],
  oneSide: 'R',
  view: { az: 292, el: 9, dist: 4.4, at: [-0.05, 0.96, -0.36] },
  views: [['Angle', 292], ['Side', 270], ['Front', 340], ['Back', 232]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley low, clip on a single handle and check the clip is closed. Take it in one hand, palm forward, thumb wrapped around. Turn to face away and step forward until the weights lift. Put your opposite foot ahead, knees soft. Let your arm hang a little behind you, cable beside your body, shoulder relaxed.'],
    ['Curl', 'Bend your elbow to bring the handle up and forward. Your elbow stays behind your ribs and your wrist stays straight. Stop when your hand is a little higher than your elbow, before your elbow or shoulder rolls forward. Hold briefly.'],
    ['Lower', 'Take two to three seconds to let your arm go back until it’s almost straight, with your elbow still behind you. After your last rep, step back toward the machine until the weights rest, then let go. Switch arms, with your other foot ahead.'],
  ],
  lookFor: 'From the side, your upper arm stays angled a little behind your body and barely moves. Only your forearm swings up.',
  mistake: 'Swinging your elbow forward to finish the curl, or leaning forward to help. Use less weight and keep your elbow behind your ribs. If the front of your shoulder feels strained, step back a little so your arm hangs closer to your side. Stop if you feel pain.',
  pose: (d) => bayesian(d),
  gear: (m) => station(m),
};

export const PULLEY = COLUMN.clone().add(V(0, PULLEY_Y, 0.13));
/** From the pulley to the grip with the weights down. */
export const WOUND = 0.86;
/** The low pulley behind, and the handle in the hand. */
export function station(m: Materials): Gear {
  const col = column(m, COLUMN, V(0, 0, 1), PULLEY_Y);
  const h = handle(m);
  return {
    root: group(col.frame, col.cable, h), parts: { column: col.frame, cable: col.cable, handle: h },
    move(p, _F, eye) { col.run(aim(h, p.at!.handle, V(1, 0, 0), col.pulley), WOUND - 0.125); col.see(eye); },
  };
}
