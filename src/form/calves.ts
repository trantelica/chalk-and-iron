// A foot rising and sinking over its ball on the edge of a step.
import { BALL, V, rad, type Leg } from './figure';

/** The ball of the foot rests this far above the step. */
const THICK = 0.08 + BALL[0];

/** The foot when its heel is `lift` degrees above level, or below it when negative. `ball` is the point on the step, under the ball. */
export function overBall(s: number, half: number, top: number, z: number, lift: number): Omit<Leg, 'toes'> & { toes: NonNullable<Leg['toes']> } {
  const t = rad(lift);
  const toe = V(0, -Math.sin(t), Math.cos(t));
  const sole = V(0, Math.cos(t), Math.sin(t));
  const ankle = V(s * half, top + THICK + 0.014 * Math.max(0, -Math.sin(t)), z).addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]);
  return { ankle, toe, sole, toes: V(0, 0, 1) };
}
