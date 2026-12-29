// The form lab: draws a lift outside the app, for building it and for the
// pictures and recordings its review needs (docs/FORM_DEMOS.md Section 4).
// Start it with `npm run form -- lab`, then open
//   /tests/form/lab/?lift=<slug>&show=sheet | grips | map | marks | play
// show=marks names the shoulders, the elbows and the pose's own landmarks at the
// far end, from the side and from above. show=play takes view=<name>, words=1, and
// fault=stall | short | rush with rep=<0 to 3> and phase=<n>, which spoils one rep
// for the reviewer to find: it sinks back halfway, stops short, or hurries and waits.
import { Box3, Raycaster, Vector3, type Mesh, type Object3D } from 'three';
import { SIDES } from '@/form/figure';
import { momentAt, repSeconds, viewOf, type Lift } from '@/form/lift';
import { DEMOS, type Slug } from '@/form/lifts';
import type { Rig } from '@/form/rig';
import { Stage, formColors } from '@/form/stage';
import { placeAt, rigFor } from '../measure';

const q = new URLSearchParams(location.search);
const out = document.getElementById('out')!;
const slug = (q.get('lift') ?? Object.keys(DEMOS)[0]) as Slug;
const show = q.get('show') ?? 'sheet';

function add<K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
}
/** Leaves out all of the body but one hand and its forearm. */
function onlyHand(rig: Rig, side: 'L' | 'R' | null) {
  const s = side === 'L' ? 1 : -1;
  for (const t of rig.tubes) t.mesh.visible = !side || (t.part === 'forearm' && t.side === side);
  rig.skull.visible = !side;
  for (const [k, own] of SIDES) rig.hands[k].root.visible = !side || own === s;
}
/** Where to stand to see one hand's thumb at every one of these depths: on the thumb's side, with as little as possible in the way. */
function thumbView(lift: Lift, side: 'L' | 'R', depths: number[]): { az: number; el: number } {
  const rig = rigFor(lift);
  onlyHand(rig, side);
  const views = [-20, 5, 30, 55].flatMap((el) => Array.from({ length: 24 }, (_, i) => ({ az: i * 15 - 180, el, score: 0 })));
  for (const d of depths) {
    placeAt(rig, lift, d);
    const own = rig.hands[side];
    const thumb = new Box3().setFromObject(own.thumb).getCenter(new Vector3());
    // From the thumb's side and a little from the palm's.
    const out = thumb.clone().sub(own.root.position).normalize().addScaledVector(new Vector3(0, 0, -1).applyQuaternion(own.root.quaternion), 0.7).normalize();
    const things: Mesh[] = [];
    for (const root of [rig.body, rig.gear!.root]) root.traverseVisible((o) => { if ((o as Mesh).isMesh) things.push(o as Mesh); });
    for (const v of views) {
      const [a, e] = [(v.az * Math.PI) / 180, (v.el * Math.PI) / 180];
      const way = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
      const hit = new Raycaster(thumb.clone().addScaledVector(way, 0.9), way.clone().negate()).intersectObjects(things, false)[0];
      let first: Object3D | null = hit?.object ?? null;
      while (first && first !== own.root) first = first.parent;
      v.score += out.dot(way) + (first ? 2 : 0);
    }
  }
  rig.dispose();
  return views.sort((a, b) => b.score - a.score)[0];
}
/** One drawing, copied out so that one stage can fill a whole page. */
function shot(stage: Stage, grid: Element, w: number, h: number, label: string) {
  const f = add(grid, 'figure');
  const c = add(f, 'canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(stage.gl.domElement, 0, 0, w, h);
  add(f, 'figcaption', label);
}
function words(lift: Lift) {
  const list = add(out, 'ol');
  for (const [title, text] of lift.steps) add(list, 'li', `${title}: ${text}`);
  add(out, 'p', `Look for: ${lift.lookFor}`);
  add(out, 'p', `Common mistake: ${lift.mistake}`);
}

async function main() {
  const { lift } = await DEMOS[slug].load();
  const canvas = document.createElement('canvas');
  const stage = new Stage(canvas, formColors());
  stage.load(lift);
  if (show === 'sheet') {
    add(out, 'h1', lift.name);
    const grid = add(out, 'div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = 'repeat(5, 300px)';
    stage.size(300, 330, 1);
    for (const v of lift.views) for (const d of [0, 0.25, 0.5, 0.75, 1]) {
      stage.view = viewOf(lift, v);
      stage.draw(d, 1.1);
      shot(stage, grid, 300, 330, `${v[0]} ${d}`);
    }
  } else if (show === 'grips') {
    add(out, 'h1', `${lift.name}: hands and feet`);
    const grid = add(out, 'div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = 'repeat(5, 300px)';
    stage.size(300, 300, 1);
    // The hands all the way through the rep, since one can turn over partway and be right at both ends; the feet at both ends.
    const rows = [...SIDES.map(([k, s]) => ({ part: 'hand' as const, k, s, depths: [0, 0.25, 0.5, 0.75, 1] })), ...SIDES.map(([k, s]) => ({ part: 'foot' as const, k, s, depths: [0, 1] }))];
    for (const { part, k, s, depths } of rows) for (const d of depths) {
      const p = lift.pose(d);
      const o: Vector3 = part === 'hand' ? p.arm[k].hand : p.leg[k].ankle;
      stage.view = { az: Number(q.get('az') ?? s * (part === 'foot' && o.y > 0.7 ? 150 : 60)), el: 14, dist: 1.1, at: [o.x, o.y, o.z] };
      stage.draw(d);
      shot(stage, grid, 300, 300, `${k === 'L' ? 'Left' : 'Right'} ${part}, ${d}`);
    }
    // Closer, from the thumb's side: a hand that belongs on the other arm looks right from outside (Nate, 29 Dec 2026).
    add(out, 'h1', 'Closer, from the thumb side, with the rest of the body left out');
    const close = add(out, 'div');
    close.className = 'grid';
    close.style.gridTemplateColumns = 'repeat(5, 300px)';
    for (const [k] of SIDES) {
      const depths = [0, 0.25, 0.5, 0.75, 1];
      if (lift.pose(0).arm[k].flat) continue;
      const { az, el } = thumbView(lift, k, depths);
      onlyHand(stage.rig, k);
      for (const d of depths) {
        const o = lift.pose(d).arm[k].hand;
        stage.view = { az, el, dist: 0.55, at: [o.x, o.y, o.z] };
        stage.draw(d);
        shot(stage, close, 300, 300, `${k === 'L' ? 'Left' : 'Right'} hand, ${d}`);
      }
    }
    onlyHand(stage.rig, null);
  } else if (show === 'marks') {
    add(out, 'h1', `${lift.name}: where things are at the far end`);
    const grid = add(out, 'div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = 'repeat(2, 740px)';
    stage.size(740, 560, 1);
    const p = lift.pose(1);
    const mid = p.arm.L.hand.clone().add(p.arm.R.hand).multiplyScalar(0.5);
    for (const [label, el] of [['Side', 2], ['From above', 89]] as const) {
      stage.view = { az: 90, el, dist: 2.1, at: [0, mid.y - 0.05, mid.z] };
      stage.draw(1);
      shot(stage, grid, 740, 560, label);
      const pen = (grid.lastElementChild!.firstElementChild as HTMLCanvasElement).getContext('2d')!;
      const ink = getComputedStyle(document.documentElement);
      pen.font = `15px ${ink.getPropertyValue('--body-font')}`;
      const F = stage.rig.F;
      const marks: [string, Vector3][] = [['shoulder', F.UL.o], ['elbow', F.AL.o], ['hand', p.arm.L.hand], ...Object.entries(p.at ?? {}).map(([k, v]): [string, Vector3] => [k === 'hands' ? 'between the hands' : k, v])];
      marks.forEach(([name, v], i) => {
        const q = v.clone().project(stage.cam);
        const [x, y] = [((q.x + 1) / 2) * 740, ((1 - q.y) / 2) * 560];
        const row = 60 + i * 26;
        pen.strokeStyle = pen.fillStyle = ink.getPropertyValue('--form-line');
        pen.beginPath(); pen.moveTo(150, row - 5); pen.lineTo(x, y); pen.stroke();
        pen.beginPath(); pen.arc(x, y, 4, 0, 7); pen.fill();
        pen.fillText(name, 12, row);
      });
    }
  } else if (show === 'map') {
    add(out, 'h1', `${lift.name}: muscles`);
    const map = add(out, 'canvas');
    const spots = stage.map(lift, map, 720, 480, 1);
    for (const s of spots) add(out, 'p', `${s.back ? 'Back' : 'Front'} · ${s.muscle} · ${lift.main.includes(s.muscle) ? 'Main' : lift.steady?.includes(s.muscle) ? 'Holds steady' : 'Helps'} · at ${Math.round(s.x)}, ${Math.round(s.y)}`);
  } else {
    const view = lift.views.find(([label]) => label === (q.get('view') ?? lift.views[0][0]))!;
    stage.view = viewOf(lift, view);
    const f = add(out, 'figure');
    f.append(canvas);
    const w = Math.min(innerWidth, 720);
    canvas.style.cssText = `width:${w}px;height:${w}px`;
    stage.size(w, w, devicePixelRatio);
    const cap = add(f, 'div');
    cap.id = 'cap';
    if (q.get('words')) words(lift);
    const all = repSeconds(lift);
    const fault = q.get('fault');
    const [badRep, badPhase] = [Number(q.get('rep') ?? 2), Number(q.get('phase') ?? lift.phases.length - 1)];
    /** Draws the moment this many seconds in. A recorder calls it frame by frame, so nothing depends on the computer's speed. */
    const go = (t: number) => {
      const { phase, depth } = momentAt(lift, t);
      const p = lift.phases[phase];
      let d = depth;
      if (fault && Math.floor(t / all) === badRep) {
        if (fault === 'short') d = depth * 0.72;
        else if (phase === badPhase) {
          const u = 1 - (depth - p.to) / (p.from - p.to);
          // Goes halfway, sinks back a third, then finishes; or gets there in half the time.
          const spoiled = fault === 'rush' ? Math.min(1, u * 2) : u < 0.5 ? u * 1.1 : u < 0.7 ? 0.55 - (u - 0.5) * 1.6 : 0.23 + (u - 0.7) * (0.77 / 0.3);
          d = p.from + (p.to - p.from) * spoiled;
        }
      }
      stage.draw(d, 1.05);
      cap.textContent = p.caption;
      add(cap, 'small', p.cue);
    };
    Object.assign(window, { go, repSeconds: all });
    if (q.get('still')) go(0);
    else { const t0 = performance.now(); const tick = () => { go((performance.now() - t0) / 1000); requestAnimationFrame(tick); }; tick(); }
  }
  document.body.dataset.ready = 'yes';
}
void main();
