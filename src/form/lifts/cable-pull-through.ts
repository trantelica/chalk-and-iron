import { LEN, SIDES, V, across, both, lerp, rad, type Pose } from '../figure';
import { column, rope } from '../cables';
import { group, type Gear, type Materials } from '../gear';
import { hipsOver, shoulderOver } from '../hinge';
import type { Lift } from '../lift';

export const STANCE = { half: 0.245, turnOut: 18, inside: 0.03 };
const GIRDLE: [number, number, number] = [-0.03, -0.012, 0.012];
export const HALF = 0.042;
/** The hands hold the rope's ends this far from its ring. */
const ROPE = 0.36;

export interface Through { shin: number; thigh: number; lean: number; /** How far the arms point back from straight down, in degrees. */ arms: number }
export const through = (d: number): Through => ({ shin: lerp(7, -6, d), thigh: lerp(4, 35, d), lean: lerp(1, 58, d), arms: lerp(-18, 29, d) });

/** Facing away from the pulley, the rope between the legs, arms long. */
export function pulling(o: Through): Pose {
  const { hip, leg } = hipsOver(STANCE, o.shin, o.thigh);
  const sh = shoulderOver(hip, o.lean, GIRDLE);
  const reach = Math.sqrt(((LEN.upper + LEN.fore) * 0.997) ** 2 - (sh.x - HALF) ** 2);
  const mid = V(0, sh.y - reach * Math.cos(rad(o.arms)), sh.z - reach * Math.sin(rad(o.arms)));
  const arm: Pose['arm'] = both((s) => {
    const hand = mid.clone().add(V(s * HALF, 0, 0));
    const shoulder = V(s * sh.x, sh.y, sh.z);
    return { hand, pole: V(s, 0, -0.4), girdle: GIRDLE, front: V(0, 0, 1), thumb: across(V(0, 0, 1), shoulder, hand), over: V(s, 0, 0) };
  });
  return { hip, pelvis: o.lean, chest: o.lean, head: o.lean * 0.8, leg, arm, at: { 'between the hands': mid } };
}

export const lift: Lift = {
  name: 'Cable Pull-Through',
  title: 'Cable pull-through',
  main: ['glutes'],
  help: ['hamstrings', 'lower back', 'forearms'],
  steady: ['lower back', 'forearms'],
  view: { az: 60, el: 10, dist: 4.5, at: [0, 0.82, -0.36] },
  views: [['Angle', 60], ['Side', 90], ['Front', 10], ['Back', 145]],
  ease: true,
  phases: [
    { caption: 'Stand tall', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Hips back', cue: 'Let the rope pull your hands', seconds: 2.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Hips forward', cue: 'Breathe out', seconds: 1.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley low, clip on the rope and check the clip is closed. Face away with the cable between your legs. Reach back through your legs and take one end in each hand, palms facing each other. Stand up and walk forward until the weights lift and stay up. Feet wider than your shoulders, toes turned out a little, knees soft.'],
    ['Hips back', 'Take about two seconds to push your hips straight back toward the machine. Let your chest come down and your hands pass high between your thighs. Keep your arms long and your back flat. Stop when your hands are just behind your knees, or sooner, before your back rounds. Hold briefly.'],
    ['Hips forward', 'Squeeze your buttocks to drive your hips forward until you stand tall. Your arms only hold the rope. After your last rep, keep hold and walk backward slowly until the weights rest. Then let go and step clear of the cable.'],
  ],
  lookFor: 'From the side, your hips move back and forward while your knees keep nearly the same small bend. Your arms stay long.',
  mistake: 'Squatting down, or pulling the rope up with your arms. Push your hips back instead of down and let your arms hang long. Don’t lean back at the top. Start light, and stop if you feel pain in your back.',
  pose: (d) => pulling(through(d)),
  gear: (m) => station(m),
};

export const PULLEY = V(0, 0.2, -1.29);
/** From the pulley to between the hands with the weights down. */
export const WOUND = 0.777;
/** The low pulley behind, and the rope in the hands. */
export function station(m: Materials): Gear {
  const col = column(m, V(0, 0, -1.42), V(0, 0, 1), 0.2);
  const r = rope(m);
  return {
    root: group(col.frame, col.cable, r.root),
    parts: { column: col.frame, cable: col.cable, rope: r.root },
    move(p, _F, eye) {
      const mid = p.at!['between the hands'];
      const ring = mid.clone().addScaledVector(col.pulley.clone().sub(mid).normalize(), Math.sqrt(ROPE ** 2 - HALF ** 2));
      r.lay(ring, SIDES.map(([k]) => ({ hand: p.arm[k].hand, way: p.arm[k].thumb! })));
      col.run(ring, WOUND - Math.sqrt(ROPE ** 2 - HALF ** 2));
      col.see(eye);
    },
  };
}
