import { ARENA, ARENA_GATES, FP, YARD, yardGates, yardHalf } from '@hk/engine';

// The walls round a walled field as rectangles in world units: a band just outside the engine's field on
// every side, broken where the gates are, and a post either side of each gate. arenaView.ts draws the
// arena's; a yard has its field and gates here and its own walls in yardPlan.ts.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The wall band's thickness, outside the arena's edge. */
export const WALL = 56;
/** How much wider a gate opens than where the horde comes in; a yard's three gates a side stand closer together. */
const GATE_SLACK = 120;
const YARD_GATE_SLACK = 40;
/** A gate post's side. */
export const POST = 84;

/** A walled field round the world's origin, in world units. */
export interface Field {
  /** Half its width and height, inside the walls. */
  w: number;
  h: number;
  /** A gate's opening along the wall. */
  open: number;
  /** The gates' middles, on the field's edge. */
  gates: readonly { x: number; y: number }[];
}

function field(half: { w: number; h: number }, open: number, gates: Field['gates']): Field {
  return { w: half.w / FP, h: half.h / FP, open, gates: gates.map((g) => ({ x: g.x / FP, y: g.y / FP })) };
}

export const ARENA_FIELD: Field = field({ w: ARENA.half, h: ARENA.half }, 2 * (ARENA.gateHalf / FP) + GATE_SLACK, ARENA_GATES);

/** A run's yard (the engine's yard.ts), its gates in the engine's order: three a side, clockwise. */
export function yardField(wide: boolean): Field {
  return field(yardHalf(wide), 2 * (YARD.gateHalf / FP) + YARD_GATE_SLACK, yardGates(wide));
}

/** Whether a gate is in one of the walls along y (left or right). */
export function inSideWall(f: Field, g: { x: number }): boolean {
  return Math.abs(g.x) === f.w;
}

/** The wall's pieces: each side's band from corner to corner, minus its gates' openings. */
export function wallPieces(f: Field): Rect[] {
  const out: Rect[] = [];
  // the top and bottom walls run along x, the sides along y; each runs over the corners' squares
  for (const side of ['top', 'bottom', 'left', 'right'] as const) {
    const horizontal = side === 'top' || side === 'bottom';
    // where the gates on this side open, along the wall
    const near = side === 'top' || side === 'left';
    const half = horizontal ? f.h : f.w;
    const outer = (horizontal ? f.w : f.h) + WALL;
    const gates = f.gates.filter((g) => (horizontal ? g.y : g.x) === (near ? -half : half))
      .map((g) => (horizontal ? g.x : g.y))
      .sort((a, b) => a - b);
    let from = -outer;
    for (const at of [...gates, null]) {
      const to = at === null ? outer : at - f.open / 2;
      if (to > from) {
        const across = near ? -half - WALL : half;
        out.push(horizontal ? { x: from, y: across, w: to - from, h: WALL } : { x: across, y: from, w: WALL, h: to - from });
      }
      if (at !== null) from = at + f.open / 2;
    }
  }
  return out;
}

/** The posts either side of every gate, centred on the wall band. */
export function gatePosts(f: Field): Rect[] {
  const out: Rect[] = [];
  for (const g of f.gates) {
    const sideWall = inSideWall(f, g);
    // the band's middle, outside the edge
    const mid = sideWall ? Math.sign(g.x) * (f.w + WALL / 2) : Math.sign(g.y) * (f.h + WALL / 2);
    for (const end of [-1, 1]) {
      const along = (sideWall ? g.y : g.x) + (end * (f.open + POST)) / 2;
      const cx = sideWall ? mid : along;
      const cy = sideWall ? along : mid;
      out.push({ x: cx - POST / 2, y: cy - POST / 2, w: POST, h: POST });
    }
  }
  return out;
}
