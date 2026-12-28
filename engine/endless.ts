import type { RunConfig } from './config';
import { ticks } from './math/fixed';

// The endless yard (docs/yard.md "The endless yard"): one walled yard with the yards' own rules (yard.ts: its
// size, the lit side, the crowd, waves that end on their kills) and waves past every table, played for the
// highest wave. It stands beside the arena (arena.ts) and takes its place once the yard stages are live. The
// yard's code runs it (systems/yardStep.ts); this file holds what it has of its own.

export const ENDLESS = {
  /** Waves nobody plays to the end of: its runs end with the hero (3.5 hours at the fastest). */
  waves: 999,
  /** The chapter whose health, hurt and horde it uses, on the temple ground (see ARENA.chapter). */
  chapter: 1,
  /**
   * What makes every run end is `health`, `speed`, `guard` and `hurt` together. From wave `from` on the horde and the
   * elites have `percent` more of their health with every wave: a hero who fells all of them before they reach him takes
   * no blow, however hard it is.
   */
  health: { from: 40, percent: 20 },
  /**
   * The horde walks `percent` faster with every wave, up to `most` percent of its speed, a little over a hero's own:
   * no loop outruns it for ever.
   */
  speed: { from: 30, percent: 6, most: 400 },
  /**
   * The Holy Kick's untouchable moment (kick.ts MONK_KICK) loses `percent` of its length with every wave from `from`
   * on, until none is left. A late horde falls by the hundreds a second and fills the kick faster than that
   * moment runs out: a hero who kicked on was never hurt again, whatever a blow took.
   */
  guard: { from: 30, percent: 2 },
  /** From this wave on a blow takes `percent` more of its value with every wave. */
  hurt: { from: 20, percent: 5 },
  /** The stages' rule against running round and round (STAGE.chase): every `every` ticks of a run add `hurt` percent to a blow. */
  chase: { every: ticks(10), hurt: 25, most: 8 },
};

/** What an endless run sets in its RunConfig. */
export function endlessConfig(): { yard: 'endless'; chapter: number; waves: number } {
  return { yard: 'endless', chapter: ENDLESS.chapter, waves: ENDLESS.waves };
}

export function endlessRun(c: Pick<RunConfig, 'yard'>): boolean {
  return c.yard === 'endless';
}

/** Percent of its health a mob or an elite of wave `wave` has, over the chapter's own: 100 on every run but an endless one. */
export function endlessHealth(c: RunConfig, wave: number): number {
  return endlessRun(c) ? 100 + ENDLESS.health.percent * Math.max(0, wave - ENDLESS.health.from) : 100;
}

/** Percent of its speed the horde walks at on wave `wave`: 100 on every run but an endless one. */
export function endlessSpeed(c: RunConfig, wave: number): number {
  const { from, percent, most } = ENDLESS.speed;
  return endlessRun(c) ? Math.min(most, 100 + percent * Math.max(0, wave - from)) : 100;
}

/** The ticks a Holy Kick on wave `wave` leaves its hero untouchable, of the `guard` it does on every other run. */
export function endlessGuard(c: RunConfig, wave: number, guard: number): number {
  const { from, percent } = ENDLESS.guard;
  return endlessRun(c) ? Math.trunc((guard * Math.max(0, 100 - percent * Math.max(0, wave - from))) / 100) : guard;
}

/** Percent of its value a blow takes on wave `wave` of the run, over the chapter's own: 100 on every run but an endless one. */
export function endlessHurt(c: RunConfig, wave: number): number {
  return endlessRun(c) ? 100 + ENDLESS.hurt.percent * Math.max(0, wave - ENDLESS.hurt.from) : 100;
}
