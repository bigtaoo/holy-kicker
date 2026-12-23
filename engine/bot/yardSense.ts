import { toFp } from '../math/fixed';
import type { Player, SimState } from '../state';
import { wallLimit, within } from '../walls';
import { YARD, yardGates } from '../yard';

// What the bots know of a yard's walls (yard.ts): a step into a wall gets nowhere, so it is judged
// where it ends (yardStride); and the two styles that try to beat the yard by standing: `corner`
// in the nearest corner, `gate` in the gate the horde is coming through.

/** Standing this near its spot, a camping bot stops. */
const ARRIVED = toFp(20);

/** The step (dx, dy) from `p` as far as the yard's walls let it go; as it is on any other run. */
export function yardStride(s: SimState, p: Player, dx: number, dy: number): [number, number] {
  if (!s.yard) return [dx, dy];
  const lim = wallLimit(s.config);
  return [within(p.x + dx, lim.w) - p.x, within(p.y + dy, lim.h) - p.y];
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
