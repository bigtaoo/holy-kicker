// The walls of a walled field: the arena's (arena.ts) or a yard's (yard.ts). Everything that moves
// is kept inside them, and the horde comes in only through their gates.
import { ARENA, arenaRun, gatePoint } from './arena';
import type { RunConfig } from './config';
import { obstacleSystem } from './obstacles';
import { teleport, type Body, type SimState } from './state';
import { LATER_SIDES, YARD, yardGates, yardHalf, yardRun, type Yard } from './yard';

export interface WallLimit {
  w: number;
  h: number;
}

const ARENA_LIMIT: WallLimit = { w: ARENA.half - ARENA.inset, h: ARENA.half - ARENA.inset };
const yardLimit = (wide: boolean): WallLimit => ({ w: yardHalf(wide).w - YARD.inset, h: yardHalf(wide).h - YARD.inset });
const YARD_LIMIT = yardLimit(false);
const YARD_LIMIT_WIDE = yardLimit(true);

/** Whether a run is played inside walls: the arena or the yards. */
export function walledRun(c: RunConfig): boolean {
  return arenaRun(c) || yardRun(c);
}

/** How far from the middle a body's centre gets on a walled run. */
export function wallLimit(c: RunConfig): WallLimit {
  if (arenaRun(c)) return ARENA_LIMIT;
  return c.wide === true ? YARD_LIMIT_WIDE : YARD_LIMIT;
}

/** Clamps `v` to `lim` either side of the middle. */
export function within(v: number, lim: number): number {
  return v < -lim ? -lim : v > lim ? lim : v;
}

/** Pulls `b` back inside a walled run's walls (a body already inside is left alone). */
export function keepIn(c: RunConfig, b: Body): void {
  const lim = wallLimit(c);
  b.x = within(b.x, lim.w);
  b.y = within(b.y, lim.h);
}

/** Puts `b` in one of the walls' gates, where a mob, an elite or a boss comes in. */
export function wallPoint(s: SimState, b: Body): void {
  if (s.yard) yardPoint(s, s.yard, b);
  else gatePoint(s, b);
}

/**
 * Puts `b` in a gate of yard `y`: YARD.sidePercent percent of the time one of its side's, else
 * any, seen or not (the yard is hardly bigger than the screen, and the lit gates say where from).
 */
function yardPoint(s: SimState, y: Yard, b: Body): void {
  const at = s.ai.int(100) < YARD.sidePercent ? y.side : y.stage && y.n > 1 ? LATER_SIDES[s.ai.int(LATER_SIDES.length)] : s.ai.int(4);
  sidePoint(s, at, b);
}

/** Puts `b` in a gate of the yards' side `at` (an index of YARD_SIDES). */
export function sidePoint(s: SimState, at: number, b: Body): void {
  const g = yardGates(s.config.wide === true)[at * 3 + s.ai.int(3)];
  const along = s.ai.range(-YARD.gateHalf, YARD.gateHalf);
  const depth = YARD.inset + s.ai.range(0, YARD.gateDepth);
  // a top or bottom wall runs along x, a side wall along y
  if (at % 2 === 0) teleport(b, g.x + along, g.y - Math.sign(g.y) * depth);
  else teleport(b, g.x - Math.sign(g.x) * depth, g.y + along);
}

/** A walled run's last step: everything that moved is back inside the walls. */
export function arenaSystem(s: SimState): void {
  const c = s.config;
  if (!walledRun(c)) return;
  for (const p of s.players) keepIn(c, p);
  for (const m of s.mobs) keepIn(c, m);
  for (const e of s.elites) keepIn(c, e);
  if (s.boss) keepIn(c, s.boss);
  obstacleSystem(s);
}
