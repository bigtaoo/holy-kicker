import { TICK_RATE, YARD, yardWarns, type Yard } from '@hk/engine';
import type { Vec } from './camera';
import { foeNear } from './doorPlan';

// How a yard looks (the yard prototype, engine yard.ts), the pure part: how bright each side's gates
// burn, the short dark while the hero changes yards, each yard's ground tint, and the camera kept
// inside the walls. No Pixi here, so it is tested next to the source; yardView.ts draws it.

/** Gates the horde does not come through just now: seen, but out of the way. */
export const GATE_DIM = 0.22;
/** The next side's gates blink this many times a second while they warn. */
const BLINK_HZ = 2.5;
/** Real seconds from dark to clear at a yard's change, and the dark's depth; it falls as fast before it. */
export const DIM_HALF = 0.15;
const DIM_MAX = 0.85;

/** How bright side `side`'s gates burn, 0 to 1, `alpha` of the way through the last tick. */
export function gateLevel(y: Yard, side: number, alpha: number): number {
  // the doors are open: no horde comes
  if (y.pause > 0) return 0;
  // the hall's foe is on its way: the far wall alone lights up
  const near = foeNear(y, alpha);
  if (near > 0) return side === 0 ? near : 0;
  if (side === y.side) return 1;
  if (side !== y.next || !yardWarns(y)) return GATE_DIM;
  // the blink starts dim, so nothing jumps as the warning begins
  const secs = (YARD.warnTicks - y.sideT + alpha) / TICK_RATE;
  return GATE_DIM + (1 - GATE_DIM) * (0.5 - 0.5 * Math.cos(2 * Math.PI * BLINK_HZ * secs));
}

/**
 * The dark over the field, 0 to 1: it falls over the last ticks of the pause, is darkest as the hero
 * stands in the next yard, and clears again. `since` is the seconds since the yard last changed.
 */
export function yardDim(y: Yard, alpha: number, since: number): number {
  const out = since < DIM_HALF ? 1 - since / DIM_HALF : 0;
  const left = (y.pause - alpha) / TICK_RATE;
  const into = y.pause > 0 && left < DIM_HALF ? 1 - Math.max(0, left) / DIM_HALF : 0;
  return DIM_MAX * Math.max(out, into);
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
