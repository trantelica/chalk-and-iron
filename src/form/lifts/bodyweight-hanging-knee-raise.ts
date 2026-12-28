import { LEN, V, both, eased, lerp, rad } from '../figure';
import { BAR, hipUnder, pullUpBar } from '../hanging';
import type { Girdle } from '../stand';
import type { Lift } from '../lift';

const HALF = 0.25;

export const lift: Lift = {
  name: 'Bodyweight Hanging Knee Raise',
  title: 'Hanging knee raise',
  main: ['abs'],
  help: ['obliques', 'forearms'],
  steady: ['forearms'],
  mapNote: 'Your hip flexors lift your thighs. Two of the main ones lie deep at the front of your hips and aren’t shown here. Your abs steady your body and curl your hips toward your ribs.',
  view: { az: 52, el: 6, dist: 4.6, at: [0, 1.3, 0.05] },
  views: [['Angle', 52], ['Side', 90], ['Front', 12], ['Back', 200]],
  ease: false,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Raise', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use a fixed bar that can hold you, and a steady step to reach it. Hold the bar about shoulder width apart, palms facing away from you, thumbs wrapped around. Hang with your arms nearly straight and your legs together. Pull your shoulders slightly away from your ears and wait until you’re still.'],
    ['Raise', 'Bend your knees and bring them up toward your chest. As they rise, tighten your abs and curl your hips up toward your ribs. Bring your knees just above hip height without swinging. Hold briefly.'],
    ['Lower', 'Take about two seconds to uncurl your hips and lower your legs until they hang straight. Stop any swing before the next rep. After your last rep, put your feet back on the step before you let go.'],
  ],
  lookFor: 'From the side, your hips curl up at the top and your body doesn’t swing back and forth.',
  mistake: 'Swinging your legs up. Raise your knees only as high as you can control, and finish before your grip slips. If you can’t hang securely or do one controlled rep, start with reverse crunches lying on the floor. Stop if you feel pain in your back or shoulder.',

  pose(d) {
    const e = eased(d);
    // The hips curl only once the thighs near level.
    const curl = eased(Math.max(0, (e - 0.35) / 0.65));
    const pelvis = lerp(1, -34, curl);
    const chest = lerp(1, 4, curl);
    const girdle: Girdle = [0, 0.025, 0];
    // As the knees come forward the body drifts back a little, so that the weight stays under the bar.
    const shoulder = V(0, BAR - 0.641, lerp(-0.005, -0.075, e));
    shoulder.y = BAR - Math.sqrt(0.6186 ** 2 - (HALF - 0.185) ** 2 - shoulder.z ** 2) - girdle[1];
    const hip = hipUnder(shoulder, pelvis, chest);
    const thigh = rad(lerp(3, 112, e));
    const shin = rad(lerp(-6, 24, e) - 34 * Math.sin(Math.PI * e));
    const point = rad(lerp(38, 18, e));
    return {
      hip, pelvis, chest, head: lerp(0, 12, e),
      arm: both((s) => ({ hand: V(s * HALF, BAR, 0), pole: V(s * 0.6, 0, -1), girdle, front: V(0, 0.4, 1), over: V(0, 0, -1) })),
      leg: both((s) => {
        const knee = hip.clone().add(V(s * 0.08, -Math.cos(thigh) * LEN.thigh, Math.sin(thigh) * LEN.thigh));
        const top = V(s * 0.09, hip.y, hip.z);
        knee.sub(top).setLength(LEN.thigh).add(top);
        const ankle = knee.clone().add(V(-s * 0.005, -Math.cos(shin), Math.sin(shin)).setLength(LEN.shin));
        const a = shin - point;
        return { ankle, knee, toe: V(0, Math.sin(a), Math.cos(a)), sole: V(0, Math.cos(a), -Math.sin(a)) };
      }),
    };
  },
  gear(m) {
    const g = pullUpBar(m);
    return { root: g.root, parts: { bar: g.bar }, move(_p, _F, eye) { g.see(eye); } };
  },
};
