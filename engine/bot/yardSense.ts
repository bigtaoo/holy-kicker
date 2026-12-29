import { VIEW, VIEW_WIDE } from '../config';
import type { SignId } from '../doors';
import { clearLine, flowTo, wayFrom } from '../flow';
import { cellAt, cellX, cellY } from '../terrain';
import { toFp } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { CLEAR, clearOf, terrainOf } from '../obstacles';
import type { Player, SimState } from '../state';
import { wallLimit, within } from '../walls';
import { YARD, yardGates, yardHalf } from '../yard';

// What the bots know of a yard's walls (yard.ts): a step into a wall gets nowhere, so it is judged
// where it ends (yardStride); the two styles that try to beat the yard by standing: `corner` in the
// nearest corner, `gate` in the gate the horde is coming through; the lap the circling styles run
// along the walls (lapGoal); which of a stage's doors a style walks to (doorChoice); and what of the
// yard a player's screen shows (onScreen).

/** Standing this near its spot, a camping bot stops. */
const ARRIVED = toFp(20);

/** A long step is walked in pieces this long, so it slides along a stone and never leaps it. */
const PIECE = toFp(60);

/** The step (dx, dy) from `p` as far as the yard's walls, stones and ponds let it go; as it is on any other run. */
export function yardStride(s: SimState, p: Player, dx: number, dy: number): [number, number] {
  if (!s.yard) return [dx, dy];
  const lim = wallLimit(s.config);
  if (!terrainOf(s)) return [within(p.x + dx, lim.w) - p.x, within(p.y + dy, lim.h) - p.y];
  const at = { x: p.x, y: p.y, px: p.x, py: p.y };
  const n = Math.max(1, Math.trunc(Math.max(Math.abs(dx), Math.abs(dy)) / PIECE));
  for (let i = 0; i < n; i++) {
    at.x = within(at.x + Math.trunc(dx / n), lim.w);
    at.y = within(at.y + Math.trunc(dy / n), lim.h);
    clearOf(s, at, CLEAR.hero);
  }
  return [at.x - p.x, at.y - p.y];
}

/** The way (dx, dy) from `p` to a place he wants to be, round what stands between. */
export function roundTo(s: SimState, p: Player, [dx, dy]: [number, number]): [number, number] {
  const g = terrainOf(s);
  if (!g || clearLine(g, p.x, p.y, p.x + dx, p.y + dy, false)) return [dx, dy];
  const at = cellAt(g, p.x, p.y);
  const next = wayFrom(flowTo(g, [cellAt(g, p.x + dx, p.y + dy)], false), at);
  return next === at ? [dx, dy] : [cellX(g, next) - p.x, cellY(g, next) - p.y];
}

/**
 * The signs a style walks to, the wanted first (docs/yard-design.md "Doors"): the safe ones for a casual
 * player, the Sutra before the Coin or, `greedy`, the Coin before all. A skilled one knows what they are
 * worth: the Coin's double experience first, the Elite's chest before the lesser safe ones, and the Stele,
 * whose curse pays only copper, last.
 */
const DOOR_ORDER = {
  safe: ['sutra', 'coin', 'medicine', 'merchant', 'bell', 'mark', 'blood', 'elite', 'stele'],
  greedy: ['coin', 'sutra', 'medicine', 'merchant', 'bell', 'mark', 'blood', 'elite', 'stele'],
  bold: ['coin', 'sutra', 'elite', 'medicine', 'mark', 'merchant', 'bell', 'blood', 'stele'],
} as const satisfies Record<string, readonly SignId[]>;
export type DoorHabit = keyof typeof DOOR_ORDER;
/** Under this percent of his health any style wants the Medicine. */
const MEDICINE_UNDER = 60;

/**
 * The gate of the door `p` walks to among those standing open, -1 while none does. With `want` he takes that sign
 * wherever it shows, hurt or not: how the tool weighs one sign against a bot's usual choice.
 */
export function doorChoice(s: SimState, p: Player, habit: DoorHabit, want?: SignId): number {
  const doors = s.yard?.stage?.doors ?? [];
  if (doors.length === 0) return -1;
  const hurt = p.hp * 100 < p.maxHp * MEDICINE_UNDER;
  const order: readonly SignId[] = DOOR_ORDER[habit];
  const rank = (sign: SignId | 'hall') => sign === want ? -2 : sign === 'hall' || (hurt && sign === 'medicine') ? -1 : order.indexOf(sign);
  return doors.reduce((best, d) => (rank(d.sign) < rank(best.sign) ? d : best)).gate;
}

/** Whether a thing is on the screen of `p`'s player. In a yard the camera stops at the walls, like the client's. */
export function onScreen(s: SimState, p: Player): (o: { x: number; y: number }) => boolean {
  const wide = s.config.wide === true;
  const v = wide ? VIEW_WIDE : VIEW;
  const half = yardHalf(wide);
  const cx = s.yard ? within(p.x, Math.max(0, half.w - v.halfW)) : p.x;
  const cy = s.yard ? within(p.y, Math.max(0, half.h - v.halfH)) : p.y;
  return (o) => Math.abs(o.x - cx) <= v.halfW && Math.abs(o.y - cy) <= v.halfH;
}

/** The way into the door in gate `gate`. */
export function doorGoal(s: SimState, p: Player, gate: number): [number, number] {
  const g = yardGates(s.config.wide === true)[gate];
  return roundTo(s, p, [g.x - p.x, g.y - p.y]);
}

/** The way to a point `ahead` (brads) of `p` on the lap round the yard, an oval `margin` inside its walls. */
export function lapGoal(s: SimState, p: Player, margin: number, ahead: number): [number, number] {
  const lim = wallLimit(s.config);
  const w = lim.w - margin;
  const h = lim.h - margin;
  // the angle as if the oval were a circle: each axis in shares of its own half
  const a = (atan2B(Math.trunc((p.y * TRIG_ONE) / h), Math.trunc((p.x * TRIG_ONE) / w)) + ahead) & (BRAD_FULL - 1);
  return roundTo(s, p, [Math.trunc((cosB(a) * w) / TRIG_ONE) - p.x, Math.trunc((sinB(a) * h) / TRIG_ONE) - p.y]);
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
  return Math.abs(dx) <= ARRIVED && Math.abs(dy) <= ARRIVED ? [0, 0] : roundTo(s, p, [dx, dy]);
}
