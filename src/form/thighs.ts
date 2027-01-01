// The two machines that swing the thighs apart or together from a seat.
import { LEN, V, both, deg, rad, type Pose } from './figure';
import { box, cyl, group, put, type Gear, type Materials } from './gear';
import { column } from './cables';
import { legChair, legSeat, legSitting } from './sit';

export const HIP = legSeat(0.5);
export const GRIP = V(0.33, 0.02, -0.02);
/** How far forward of hanging the shins lean. */
const SHIN = rad(7);

/** Sitting with each thigh turned out this many degrees from straight ahead. */
export const thighsAt = (open: number): Pose => {
  const a = rad(open);
  return {
    ...legSitting(HIP, GRIP),
    leg: both((s) => {
      const way = V(s * Math.sin(a), 0, Math.cos(a));
      const knee = HIP.clone().add(V(s * 0.09, 0, 0)).addScaledVector(way, LEN.thigh);
      return { knee, ankle: knee.clone().addScaledVector(way, LEN.shin * Math.sin(SHIN)).add(V(0, -LEN.shin * Math.cos(SHIN), 0)), toe: way.clone() };
    }),
  };
};

/** The machine: a pad against each thigh just above the knee, on arms that turn under the hips. `side` is 1 for pads outside, -1 for pads between. */
export const thighMachine = (m: Materials, side: 1 | -1, start: number, tie: number): Gear => thighParts(m, side, start, tie).gear;
/** The same with its pieces at hand, for the lesson that sets its width. */
export function thighParts(m: Materials, side: 1 | -1, start: number, tie: number) {
  const { seat, back, handles, stand } = legChair(m, HIP, GRIP, 0.34);
  const low = -0.2;
  const foot = -LEN.shin * Math.cos(SHIN) - 0.08;
  const arm = (s: number) => {
    const x = s * (side > 0 ? 0.125 : -0.098);
    const g = group(
      box(0.045, 0.15, 0.2, m.pad, x, 0.0, 0.33), box(0.03, 0.2, 0.04, m.steel, x, low + 0.1, 0.33),
      box(0.04, 0.04, 0.42, m.steel, s * 0.118, low, 0.2), box(0.13, 0.04, 0.04, m.steel, s * 0.06, low, 0),
      box(0.03, low - foot, 0.04, m.steel, s * 0.118, (low + foot) / 2, 0.4), box(0.03, 0.025, 0.16, m.steel, s * 0.118, foot - 0.013, 0.46), box(0.17, 0.025, 0.27, m.frame, s * 0.03, foot - 0.013, 0.52),
      put(cyl(0.03, 0.09, m.iron, 'y', 20), 0, low, 0),
    );
    if (side < 0) g.add(box(0.24, 0.03, 0.04, m.steel, 0, low, 0.33));
    g.position.set(s * 0.09, HIP.y, HIP.z);
    return g;
  };
  const [left, right] = [arm(1), arm(-1)];
  // The wire pulls on a crank under the seat that turns with the right-hand arm.
  const crank = box(0.03, 0.025, 0.17, m.steel, -Math.sin(rad(tie)) * 0.065, low - 0.045, Math.cos(rad(tie)) * 0.065);
  crank.rotation.y = -rad(tie);
  right.add(crank);
  stand.add(box(0.26, 0.05, 0.1, m.frame, 0, HIP.y + low - 0.05, HIP.z));
  const col = column(m, V(-0.64, 0, HIP.z - 0.5), V(0, 0, 1), HIP.y + low - 0.05, 1.5);
  const end = (open: number) => { const a = rad(open + tie); return V(-0.09 - Math.sin(a) * 0.14, HIP.y + low - 0.045, HIP.z + Math.cos(a) * 0.14); };
  const rest = col.pulley.distanceTo(end(start));
  const gear: Gear = {
    root: group(seat, back, handles, stand, left, right, col.frame, col.cable),
    parts: { seat, 'back pad': back, handles, frame: stand, 'left pad': left, 'right pad': right, column: col.frame },
    move(p, _F, eye) {
      const knee = p.leg.L.knee!;
      const open = deg(Math.atan2(knee.x - 0.09, knee.z - HIP.z));
      left.rotation.y = rad(open); right.rotation.y = -rad(open);
      col.run(end(open), rest);
      col.see(eye);
    },
  };
  return { gear, stand, left, right, crank, col, end, rest };
}
