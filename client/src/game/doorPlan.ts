import { DOORS, STAGE, TICK_RATE, type Door, type SignId } from '@hk/engine';

// The doors a yard opens (docs/yard-design.md "Doors", engine doors.ts), the pure part: where each door
// stands and what its sign shows, how its light comes up, and the light that shows a hero who lingers
// the way. No Pixi here, so it is tested next to the source; doorView.ts draws it.

/** Seconds the gold light and the sign take to come up. */
const RISE = 0.6;
/** Seconds of open doors before the way is shown, and how long that light takes to come. */
const WAY_AFTER = 4;
const WAY_RISE = 0.8;
/** The hall's sign is this much larger than a yard's. */
const HALL_SIZE = 1.3;

/** Each sign's picture; the hall's stands in for its foe's mark until that is drawn. */
export const SIGN_ICON: Readonly<Record<SignId | 'hall', string>> = {
  sutra: 'codex',
  medicine: 'train_hp',
  coin: 'copper',
  elite: 'wrath',
  merchant: 'patrol',
  blood: 'bowl',
  bell: 'bell',
  stele: 'vow',
  hall: 'roar',
};

export interface DoorMark {
  /** The gate's middle on the field's edge, in world units. */
  x: number;
  y: number;
  /** Its frame in the icon sheet. */
  icon: string;
  sign: SignId | 'hall';
  size: number;
}

/** The open doors, at the `gates` they stand in (world units, the engine's order). */
export function doorMarks(doors: readonly Door[], gates: readonly { x: number; y: number }[]): DoorMark[] {
  return doors.map(({ gate, sign }) => ({
    x: gates[gate].x,
    y: gates[gate].y,
    icon: SIGN_ICON[sign],
    sign,
    size: sign === 'hall' ? HALL_SIZE : 1,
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

/** The gates that ever turn into doors. */
export const DOOR_GATES: readonly number[] = [...DOORS.pair, DOORS.single];

/** How near the hall's foe is, 0 to 1, from the hero's coming in; 0 outside the hall and once it is in. */
export function foeNear(y: { n: number; stage?: { foeT: number } }, alpha: number): number {
  if (!y.stage || y.n !== STAGE.count || y.stage.foeT <= 0) return 0;
  return share(1 - (y.stage.foeT - alpha) / STAGE.hall.foeTicks);
}
