import type { SignId } from '../doors';
import { toFp } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Player, SimState } from '../state';
import { wallLimit, within } from '../walls';
import { YARD, yardGates } from '../yard';

// What the bots know of a yard's walls (yard.ts): a step into a wall gets nowhere, so it is judged
// where it ends (yardStride); the two styles that try to beat the yard by standing: `corner` in the
// nearest corner, `gate` in the gate the horde is coming through; the lap the circling styles run
// along the walls (lapGoal); and which of a stage's doors a style walks to (doorChoice).

/** Standing this near its spot, a camping bot stops. */
const ARRIVED = toFp(20);

/** The step (dx, dy) from `p` as far as the yard's walls let it go; as it is on any other run. */
export function yardStride(s: SimState, p: Player, dx: number, dy: number): [number, number] {
  if (!s.yard) return [dx, dy];
  const lim = wallLimit(s.config);
  return [within(p.x + dx, lim.w) - p.x, within(p.y + dy, lim.h) - p.y];
}

/**
 * The signs a style walks to, the wanted first (docs/yard-design.md "Doors"): the safe ones for a casual
 * player. A skilled one knows what they are worth: the Coin's double experience first, the Elite's chest
 * before the lesser safe ones, and the Stele, whose curse pays only copper, last.
 */
const SAFE_FIRST: readonly SignId[] = ['sutra', 'coin', 'medicine', 'merchant', 'bell', 'blood', 'elite', 'stele'];
const BOLD_FIRST: readonly SignId[] = ['coin', 'sutra', 'elite', 'medicine', 'merchant', 'bell', 'blood', 'stele'];
/** Under this percent of his health any style wants the Medicine. */
const MEDICINE_UNDER = 60;

/** The gate of the door `p` walks to among those standing open, -1 while none does. */
export function doorChoice(s: SimState, p: Player, bold: boolean): number {
  const doors = s.yard?.stage?.doors ?? [];
  if (doors.length === 0) return -1;
  const hurt = p.hp * 100 < p.maxHp * MEDICINE_UNDER;
  const order = bold ? BOLD_FIRST : SAFE_FIRST;
  const rank = (sign: SignId | 'hall') => (sign === 'hall' || (hurt && sign === 'medicine') ? -1 : order.indexOf(sign));
  return doors.reduce((best, d) => (rank(d.sign) < rank(best.sign) ? d : best)).gate;
}

/** The way into the door in gate `gate`. */
export function doorGoal(s: SimState, p: Player, gate: number): [number, number] {
  const g = yardGates(s.config.wide === true)[gate];
  return [g.x - p.x, g.y - p.y];
}

/** The way to a point `ahead` (brads) of `p` on the lap round the yard, an oval `margin` inside its walls. */
export function lapGoal(s: SimState, p: Player, margin: number, ahead: number): [number, number] {
  const lim = wallLimit(s.config);
  const w = lim.w - margin;
  const h = lim.h - margin;
  // the angle as if the oval were a circle: each axis in shares of its own half
  const a = (atan2B(Math.trunc((p.y * TRIG_ONE) / h), Math.trunc((p.x * TRIG_ONE) / w)) + ahead) & (BRAD_FULL - 1);
  return [Math.trunc((cosB(a) * w) / TRIG_ONE) - p.x, Math.trunc((sinB(a) * h) / TRIG_ONE) - p.y];
}

/** The way to a camping style's spot, nowhere once there. Outside a yard it stands where it is. */
export function campSpot(s: SimState, p: Player, style: 'corner' | 'gate'): [number, number] {
  if (!s.yard) return [0, 0];
  const lim = wallLimit(s.config);
  let x = p.x < 0 ? -lim.w : lim.w;
  let y = p.y < 0 ? -lim.h : lim.h;
  if (style === 'gate') {
    const g = yardGates(s.config.wide === true)[s.yard.side * 3 + 1];
    x = within(g.x, lim.w - YARD.gateDepth);
    y = within(g.y, lim.h - YARD.gateDepth);
  }
  const dx = x - p.x;
  const dy = y - p.y;
  return Math.abs(dx) <= ARRIVED && Math.abs(dy) <= ARRIVED ? [0, 0] : [dx, dy];
}
