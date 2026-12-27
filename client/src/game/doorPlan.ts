import { DOORS, FP, STAGE, TICK_RATE, YARD, type SignId } from '@hk/engine';
import type { Vec } from './camera';

// The doors a yard opens (docs/yard-design.md "Doors", engine doors.ts), the pure part: where each door
// stands and what its sign shows, how its light comes up, and the light that shows a hero who lingers
// the way. No Pixi here, so it is tested next to the source; doorView.ts draws it.

/** Seconds the gold light and the sign take to come up. */
const RISE = 0.6;
/** Seconds of open doors before the way is shown, and how long that light takes to come. */
const WAY_AFTER = 4;
const WAY_RISE = 0.8;
/** The one door north, to the hall or out of it, has a sign this much larger than a yard's. */
const HALL_SIZE = 1.3;

/** What a door leads to: a yard by its sign, the hall, or from a won hall the next stage. */
export type DoorSign = SignId | 'hall' | 'next';

/** The way out of a won stage: the hall's middle gate, open to the next one. */
export const WAY_OUT: readonly { gate: number; sign: DoorSign }[] = [{ gate: DOORS.single, sign: 'next' }];

/** A sign's picture in the doors' sheet (tools/pack_yard.py): its own name, and the haunted yard's is what haunts map `map`. */
export const signIcon = (sign: DoorSign, map: number): string => (sign === 'mark' ? `mark${map}` : sign);

export interface DoorMark {
  /** The gate's middle on the field's edge, in world units. */
  x: number;
  y: number;
  /** Its frame in the doors' sheet. */
  icon: string;
  sign: DoorSign;
  size: number;
}

/** The open doors on map `map`, at the `gates` they stand in (world units, the engine's order). */
export function doorMarks(doors: readonly { gate: number; sign: DoorSign }[], gates: readonly { x: number; y: number }[],
  map: number): DoorMark[] {
  return doors.map(({ gate, sign }) => ({
    x: gates[gate].x,
    y: gates[gate].y,
    icon: signIcon(sign, map),
    sign,
    size: sign === 'hall' || sign === 'next' ? HALL_SIZE : 1,
  }));
}

const share = (v: number): number => Math.max(0, Math.min(1, v));

/** How far a door's light and sign are up, 0 to 1, `openT` ticks after it opened. */
export function doorLevel(openT: number, alpha: number): number {
  const p = share((openT + alpha) / TICK_RATE / RISE);
  return p * (2 - p);
}

/** How strong the light towards the door is, 0 to 1: none until the hero has lingered. */
export function wayLevel(openT: number, alpha: number): number {
  return share(((openT + alpha) / TICK_RATE - WAY_AFTER) / WAY_RISE);
}

/** The door nearest (x, y), or null while none is open. */
export function nearestDoor(marks: readonly DoorMark[], x: number, y: number): DoorMark | null {
  let best: DoorMark | null = null;
  for (const m of marks) if (!best || Math.hypot(m.x - x, m.y - y) < Math.hypot(best.x - x, best.y - y)) best = m;
  return best;
}

/**
 * Seconds until a hero at `at`, moving `step` a tick (world units), goes through one of the open doors, as
 * the engine takes them (doorStep.ts); Infinity while his way leads through none.
 */
export function throughIn(marks: readonly DoorMark[], openT: number, alpha: number, at: Vec, step: Vec): number {
  let ticks = Infinity;
  for (const m of marks) {
    const up = reach(at.y - m.y - DOORS.depth / FP, -step.y);
    const across = reach(Math.abs(at.x - m.x) - DOORS.halfW / FP, at.x < m.x ? step.x : -step.x);
    ticks = Math.min(ticks, Math.max(up, across));
  }
  return Math.max(ticks, YARD.pauseTicks - openT - alpha) / TICK_RATE;
}

/** Ticks to cover `far` at `speed` a tick: none once there, Infinity when it is not getting any nearer. */
function reach(far: number, speed: number): number {
  return far <= 0 ? 0 : speed > 0 ? far / speed : Infinity;
}

/** The gates that ever turn into doors. */
export const DOOR_GATES: readonly number[] = [...DOORS.pair, DOORS.single];

/** How near the hall's foe is, 0 to 1, from the hero's coming in; 0 outside the hall and once it is in. */
export function foeNear(y: { n: number; stage?: { foeT: number } }, alpha: number): number {
  if (!y.stage || y.n !== STAGE.count || y.stage.foeT <= 0) return 0;
  return share(1 - (y.stage.foeT - alpha) / STAGE.hall.foeTicks);
}
