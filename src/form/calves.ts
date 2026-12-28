// A foot rising and sinking over its ball on the edge of a step.
import { BALL, V, rad, type Leg } from './figure';

/** The ball of the foot rests this far above the step. */
const THICK = 0.081 + BALL[0];
/** How far the toes press down for each degree the heel is up. */
const PRESS = 0.23;

/** The foot when its heel is `lift` degrees above level, or below it when negative. `ball` is the point on the step, under the ball. */
export function overBall(s: number, half: number, top: number, z: number, lift: number): Omit<Leg, 'toes'> & { toes: NonNullable<Leg['toes']> } {
  const t = rad(lift);
  const toe = V(0, -Math.sin(t), Math.cos(t));
  const sole = V(0, Math.cos(t), Math.sin(t));
  const ankle = V(s * half, top + THICK + 0.014 * Math.max(0, -Math.sin(t)), z).addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]);
  // As the heel climbs the toes press down, so the front of the foot stays on the step.
  const press = Math.max(0, t) * PRESS;
  return { ankle, toe, sole, toes: V(0, -Math.sin(press), Math.cos(press)) };
}
