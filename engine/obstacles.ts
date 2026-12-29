import type { RunConfig } from './config';
import { cellAt, cellX, cellY, type Terrain, keepOut, layTerrain, solidAt, stops } from './terrain';
import { clearLine, type Flow, flowTo, wayFrom } from './flow';
import { mapOf } from './chapters';
import { toFp } from './math/fixed';
import type { MobKind } from './mobs';
import { PLANS, type Plan } from './plans';
import type { Body, SimState } from './state';
import { stageRun } from './stage';
import { YARD } from './yard';

// A stage yard's stones and ponds in the run (docs/yard-design.md "Obstacles"): which plan (plans.ts) a
// yard stands on, who they stop, and the way round them. Only the plan's number and its mirror are state;
// the terrain (terrain.ts) and the ways over it (flow.ts) follow from them.

/** A breakable jar (systems/jars.ts). */
export interface Jar {
  x: number;
  y: number;
  /** Ticks of a hero's touch it still takes. */
  hp: number;
}

/** The plan a yard stands on (Yard.plot), missing in an open yard. */
export interface Plot {
  /** Index in PLANS. */
  plan: number;
  mirror: boolean;
  /** The jars not yet broken (systems/jars.ts). */
  jars: Jar[];
}

/** How near a stone or a pond a body's centre gets: a mob's, a hero's or a big one's, and a gem's so a hero can reach it. */
export const CLEAR = { mob: toFp(36), hero: toFp(44), big: toFp(60), gem: toFp(44) } as const;

/** How a mob gets about: a walker goes round everything, a flyer over water, a ghost through stone too. */
export type Gait = 'walk' | 'fly' | 'ghost';
const GAITS: Partial<Record<MobKind, Gait>> = {
  swarm: 'ghost',
  wuchang: 'ghost',
  emerger: 'fly',
  scrap: 'fly',
  crow: 'fly',
  mosquito: 'fly',
  umbrella: 'fly',
};
export const gaitOf = (kind: MobKind): Gait => GAITS[kind] ?? 'walk';

/** The plans yard `n` of a run may stand on, by their index in PLANS: none in the first stages, a stage's first yard and its hall. */
export function plansFor(c: RunConfig, n: number): number[] {
  if (!stageRun(c) || n >= YARD.yards) return [];
  if (c.plan !== undefined) return PLANS.flatMap((p, i) => (p.id === c.plan ? [i] : []));
  if (n < 2 || (c.chapter === 1 && (c.stage ?? 1) < 3)) return [];
  const fits = (p: Plan) => c.chapter >= p.from && (p.map === undefined || p.map === mapOf(c.chapter));
  return PLANS.flatMap((p, i) => (fits(p) ? [i] : []));
}

/** The plot of yard `n` as it opens, never the last yard's plan again. */
export function newPlot(s: SimState, n: number): Plot | undefined {
  const all = plansFor(s.config, n);
  const fresh = all.filter((i) => i !== s.yard?.plot?.plan);
  const pool = fresh.length > 0 ? fresh : all;
  if (pool.length === 0) return undefined;
  return { plan: pool[s.ai.int(pool.length)], mirror: s.ai.int(2) === 1, jars: [] };
}

/** Every terrain laid so far, by plan, mirror and screen. */
const laid: (Terrain | undefined)[] = [];

/** What stands in the run's yard, null where nothing does. */
export function terrainOf(s: SimState): Terrain | null {
  const plot = s.yard?.plot;
  if (!plot) return null;
  const wide = s.config.wide === true;
  const at = plot.plan * 4 + (plot.mirror ? 2 : 0) + (wide ? 1 : 0);
  return (laid[at] ??= layTerrain(PLANS[plot.plan].pieces, wide, plot.mirror));
}

/** Moves `b`, `r` wide, out of the yard's stones and ponds. */
export function clearOf(s: SimState, b: Body, r: number, gait: Gait = 'walk'): void {
  const g = terrainOf(s);
  if (g && gait !== 'ghost') keepOut(g, b, r, gait === 'fly');
}

/** The point (x, y), or if a stone or a pond holds it the nearest one beside, `r` clear of it. */
export function dryAt(s: SimState, x: number, y: number, r: number): Body {
  const at = { x, y, px: x, py: y };
  clearOf(s, at, r);
  return at;
}

/** Whether something flying past at (x, y) is in a stone: a bullet ends there, a kicked body bursts. */
export function inStone(s: SimState, x: number, y: number): boolean {
  const g = terrainOf(s);
  return g !== null && solidAt(g, x, y, true);
}

/** Everything that moved is back out of the stones and ponds: a tick's last step, with the walls (walls.ts). */
export function obstacleSystem(s: SimState): void {
  const g = terrainOf(s);
  if (!g) return;
  for (const p of s.players) keepOut(g, p, CLEAR.hero, false);
  for (const m of s.mobs) {
    const gait = gaitOf(m.kind);
    if (gait !== 'ghost') keepOut(g, m, CLEAR.mob, gait === 'fly');
  }
  for (const e of s.elites) keepOut(g, e, CLEAR.big, false);
}

/** The point a body heads for on its way to `to`: null straight at him, else the way round what stands between. */
export type Way = (from: Body, to: Body, gait: Gait) => Body | null;

const turn: Body = { x: 0, y: 0, px: 0, py: 0 };

/** The way round this tick's stones and ponds, or undefined in an open yard. The fields lead to the nearest living hero. */
export function waysOf(s: SimState): Way | undefined {
  const g = terrainOf(s);
  if (!g || g.blocks.length === 0) return undefined;
  const goals = s.players.filter((p) => !p.dead).map((p) => cellAt(g, p.x, p.y));
  if (goals.length === 0) return undefined;
  const flows: [Flow | null, Flow | null] = [null, null];
  return (from, to, gait) => {
    const fly = gait === 'fly';
    if (gait === 'ghost' || clearLine(g, from.x, from.y, to.x, to.y, fly)) return null;
    const flow = (flows[fly ? 1 : 0] ??= flowTo(g, goals, fly));
    const at = cellAt(g, from.x, from.y);
    // over a pond it cannot walk on, or already in the hero's cell: straight on, and out it is pushed
    if (stops(g.cells[at], fly)) return null;
    const next = wayFrom(flow, at);
    if (next === at) return null;
    turn.x = cellX(g, next);
    turn.y = cellY(g, next);
    return turn;
  };
}
