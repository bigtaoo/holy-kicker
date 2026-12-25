import { LATE, MAP_RULES, RUN } from '../config';
import type { Prop, Run } from '../hazard';
import { STAGE, type StageRun } from '../stage';
import { dist, isqrt } from '../math/fixed';
import type { Body, Player, SimState } from '../state';

// The heroes' running on the late ground (maps.ts RUN; SimState.ground): what the late mobs
// watch for (systems/late.ts), a mask dancer's slow, and solid props in the way. Apart from
// hazards.ts so movePlayers can use it without a cycle through the hurting.

/** Hero p's top speed after a mask dancer's slow (it runs down here). */
export function groundTop(s: SimState, p: Player, top: number): number {
  const r = s.ground!.runs[p.owner];
  if (r.slow <= 0) return top;
  r.slow--;
  return Math.trunc((top * (100 - LATE.mask.slowPercent)) / 100);
}

/** After hero p moved at most `top` a tick: his running eases on, solid props push him out. */
export function groundMove(s: SimState, p: Player, top: number): void {
  const r = s.ground!.runs[p.owner];
  r.t = runs(r, p, top) ? r.t + 1 : 0;
  pushOut(s.ground!.props, p);
}

/** Hero p moved at most `top` a tick: his eased way goes on; whether it is still a run. */
function runs(r: Omit<Run, 'slow'>, p: Player, top: number): boolean {
  r.x += (p.vx - r.x) >> RUN.ease;
  r.y += (p.vy - r.y) >> RUN.ease;
  return top > 0 && dist(r.x, r.y) * 100 >= top * RUN.runPercent;
}

/**
 * The same in a stage's yards (StageRun.runs), where there is no late ground. Out of his run the count fades
 * instead of starting over: a circling hero is struck just when the horde has broken his stride.
 */
export function stageMove(st: StageRun, p: Player, top: number): void {
  const r = st.runs[p.owner];
  r.t = runs(r, p, top) ? Math.min(r.t + 1, STAGE.chase.every * STAGE.chase.most) : Math.max(r.t - STAGE.chase.fade, 0);
}

/** Percent of a blow hero p takes in the yards of a stage for the run he has kept up: circling is no way through one (STAGE.chase). */
export function stageChase(s: SimState, p: Player): number {
  const st = s.yard?.stage;
  if (!st || s.config.chapter < STAGE.chase.from) return 100;
  return 100 + STAGE.chase.hurt * Math.trunc(st.runs[p.owner].t / STAGE.chase.every);
}

/** Hero p is down: his running starts over. */
export function groundStill(s: SimState, p: Player): void {
  const r = s.ground!.runs[p.owner];
  r.x = r.y = r.t = 0;
}

/** Ticks hero `owner` has kept running (0 without the ground). */
export function running(s: SimState, owner: number): number {
  return s.ground?.runs[owner]?.t ?? 0;
}

/** Moves body b out of every standing solid prop. */
export function pushOut(props: readonly Prop[], b: Body): void {
  for (const q of props) {
    if (!q.solid || q.hp <= 0) continue;
    const r = q.radius + MAP_RULES.body;
    const dx = b.x - q.x;
    const dy = b.y - q.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    const d = isqrt(d2);
    if (d === 0) {
      b.x = q.x + r;
      continue;
    }
    b.x = q.x + Math.trunc((dx * r) / d);
    b.y = q.y + Math.trunc((dy * r) / d);
  }
}
