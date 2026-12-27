import { setEntering, STAGE, TICK_RATE, YARD, YARD_SIDES, yardGates, yardWarns, type Yard } from '@hk/engine';
import type { Vec } from './camera';
import { foeNear } from './doorPlan';

// How a yard looks (engine yard.ts), the pure part: how bright each gate
// burns, the short dark while the hero changes yards, each yard's ground tint, and the camera kept
// inside the walls. No Pixi here, so it is tested next to the source; yardView.ts draws it.

/** Gates the horde does not come through just now: seen, but out of the way. */
export const GATE_DIM = 0.22;
/** The next side's gates blink this many times a second while they warn. */
const BLINK_HZ = 2.5;
const GATES_A_SIDE = yardGates(false).length / YARD_SIDES.length;
/** Seconds the dark takes to fall before a yard's change, and to clear after it. */
export const DIM_HALF = 0.15;
/** Real seconds it stays whole after the change: his step to the entrance is drawn over a tick, and the camera cuts. */
export const DIM_HOLD = 0.05;

/** A trail serpent waiting at its gate: which one, and the ticks until it sets off across the yard (engine serpentGate). */
export type Crossing = { gate: number; t: number } | null;

/** How bright gate `gate` burns (its index in yardGates), 0 to 1, `alpha` of the way through the last tick. */
export function gateLevel(y: Yard, gate: number, alpha: number, crossing: Crossing = null): number {
  const side = Math.floor(gate / GATES_A_SIDE);
  // the doors are open: no horde comes
  if (y.pause > 0) return 0;
  // the hall's foe is on its way: the far wall alone lights up
  const near = foeNear(y, alpha);
  if (near > 0) return side === 0 ? near : 0;
  // the map's own set wave by its own gates: they blink until it comes, even among the horde's lit ones
  if (y.set && y.set.left > 0 && y.set.gates.includes(gate))
    return setEntering(y.set) ? 1 : blink((YARD.sideTicks - y.sideT + alpha) / TICK_RATE);
  // a trail serpent's gate blinks likewise until it sets off
  if (crossing?.gate === gate) return blink((STAGE.late.warn - crossing.t + alpha) / TICK_RATE);
  if (side === y.side) return 1;
  if (side !== y.next || !yardWarns(y)) return GATE_DIM;
  // the blink starts dim, so nothing jumps as the warning begins
  return blink((YARD.warnTicks - y.sideT + alpha) / TICK_RATE);
}

/** A warning light `secs` on, from dim to full and back. */
const blink = (secs: number) => GATE_DIM + (1 - GATE_DIM) * (0.5 - 0.5 * Math.cos(2 * Math.PI * BLINK_HZ * secs));

/**
 * The dark over the field, 0 to 1: it falls as the change comes near, is whole as the hero stands in the
 * next yard, and clears again. `since` is the seconds since the yard last changed. A stage holds its pause
 * while the doors stand open and changes as he walks through one, `through` seconds from now (throughIn).
 */
export function yardDim(y: Yard, alpha: number, since: number, through = Infinity): number {
  const out = 1 - Math.max(0, since - DIM_HOLD) / DIM_HALF;
  const left = y.stage ? through : y.pause > 0 ? (y.pause - alpha) / TICK_RATE : Infinity;
  return Math.max(0, Math.min(1, Math.max(out, 1 - left / DIM_HALF)));
}

/** The ground's multiply tint by yard: as drawn, then dew blue, moss, dusk violet and dry straw. */
const YARD_TINT = [0xffffff, 0xbcd0f0, 0xc4dcb4, 0xd0bce8, 0xe8d4ac];

export function yardTint(n: number): number {
  return YARD_TINT[(n - 1) % YARD_TINT.length];
}

/** What the camera may show, in world units from the field's middle. */
export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * One axis of the camera's middle `c`, so a view reaching `half` either side stays from `lo` to `hi`;
 * where that is less than the view, it is centred.
 */
export function clampAxis(c: number, half: number, lo: number, hi: number): number {
  return hi - lo <= 2 * half ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, c));
}

/** Moves the camera's middle `cam`, in place, so a view of half size `w` by `h` keeps within `b`. */
export function clampView(cam: Vec, w: number, h: number, b: Bounds): void {
  cam.x = clampAxis(cam.x, w, b.left, b.right);
  cam.y = clampAxis(cam.y, h, b.top, b.bottom);
}
