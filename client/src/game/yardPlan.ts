import { YARD_SIDES } from '@hk/engine';
import { inSideWall, type Field } from './arenaWalls';

// Where a yard's walls and gates stand (the yard prototype), in world units, without Pixi; yardWalls.ts
// draws it. The view looks down at a slant, so the walls differ by side: the top one stands up past the
// field with an archway at each gate; the bottom one shows its coping first and its face below that, so
// it hides none of the field; the side ones are seen from above. Their gates open between two lantern posts.

/** The art's texels to world units (tools/yard_walls.py draws 1.25 a unit). */
export const YARD_ART = 0.8;
/** The top and bottom walls' height, coping and face. */
export const FRONT_H = 226 * YARD_ART;
/** The side walls' width from above. */
export const SIDE_W = 156 * YARD_ART;
/** The gatehouse, drawn a little over the walls' scale, and its opening as shares of its picture from the foot's middle. */
export const GATE = { w: 499 * YARD_ART * 1.15, h: 340 * YARD_ART * 1.15 };
export const ARCH = { x: 0.012, half: 0.176, h: 0.57 };
/** The lantern post, and its window's middle and half size. */
export const LAMP = { w: 190 * YARD_ART, h: 236 * YARD_ART };
export const WINDOW = { x: 0, up: LAMP.h * 0.475, w: 22, h: 26 };
/** How far a post stands over the opening's edge, so it hides the wall's cut end. */
const LAP = 14;
/** How far below the wall's foot a post's stands. */
export const STEP = 8;

/** A stretch of the top or bottom wall (its top left corner), `w` long. */
interface Front {
  x: number;
  y: number;
  w: number;
}

/** A stretch of a side wall (its top left corner), `h` long. */
interface Flank {
  x: number;
  y: number;
  h: number;
}

/** A gatehouse or a post by the middle of its foot, and the side whose light it carries (-1: a corner's, none). */
export interface Prop {
  kind: 'gate' | 'post';
  x: number;
  y: number;
  side: number;
}

/** A gate's opening: the middle of its threshold on the field's edge, and the turn that points a picture's down into the yard. */
export interface Mouth {
  x: number;
  y: number;
  side: number;
  turn: number;
}

export interface YardPlan {
  fronts: Front[];
  flanks: Flank[];
  /** From the farthest to the nearest, as they overlap. */
  props: Prop[];
  mouths: Mouth[];
}

/** The stretches from `from` to `to` left by openings `open` wide at `at`. */
function between(from: number, to: number, at: readonly number[], open: number): [number, number][] {
  const out: [number, number][] = [];
  let a = from;
  for (const g of [...at].sort((p, q) => p - q)) {
    out.push([a, g - open / 2]);
    a = g + open / 2;
  }
  out.push([a, to]);
  return out;
}

export function yardPlan(f: Field): YardPlan {
  const plan: YardPlan = { fronts: [], flanks: [], props: [], mouths: [] };
  const outer = f.w + SIDE_W;
  const foot = f.h + FRONT_H;
  for (const sign of [-1, 1]) {
    const row = f.gates.filter((g) => g.y === sign * f.h).map((g) => g.x);
    const column = f.gates.filter((g) => g.x === sign * f.w).map((g) => g.y);
    const y = sign < 0 ? -foot : f.h;
    for (const [a, b] of between(-outer, outer, row, f.open)) plan.fronts.push({ x: a, y, w: b - a });
    const x = sign < 0 ? -outer : f.w;
    for (const [a, b] of between(-f.h, f.h, column, f.open)) plan.flanks.push({ x, y: a, h: b - a });
    // the corners
    for (const y of [-f.h + STEP, foot + STEP]) plan.props.push({ kind: 'post', x: sign * (f.w + SIDE_W / 2), y, side: -1 });
  }
  const perSide = f.gates.length / YARD_SIDES.length;
  f.gates.forEach((g, i) => {
    const side = Math.floor(i / perSide);
    const half = f.open / 2;
    if (inSideWall(f, g)) {
      const x = Math.sign(g.x) * (f.w + SIDE_W / 2);
      plan.mouths.push({ x: g.x, y: g.y, side, turn: Math.sign(g.x) * (Math.PI / 2) });
      plan.props.push({ kind: 'post', x, y: g.y - half + LAP, side }, { kind: 'post', x, y: g.y + half + LAMP.h - 3 * LAP, side });
    } else if (g.y < 0) {
      plan.mouths.push({ x: g.x, y: g.y, side, turn: 0 });
      plan.props.push({ kind: 'gate', x: g.x, y: g.y + STEP, side });
    } else {
      plan.mouths.push({ x: g.x, y: g.y, side, turn: Math.PI });
      for (const end of [-1, 1])
        plan.props.push({ kind: 'post', x: g.x + end * (half + LAMP.w / 2 - LAP), y: foot + STEP, side });
    }
  });
  plan.props.sort((a, b) => a.y - b.y);
  return plan;
}
