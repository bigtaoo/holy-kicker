import type { MonkId, RelicId, SutraId } from '@hk/engine';
import { ENGINE_VERSION } from '../engineVersion';
import { mutatorOf } from '@hk/engine/mutators';
import { CHALLENGE_BOARD, LATE_MS, weekTier, type Challenge } from '@hk/protocol';
import type { RunSetup } from '../game/runSetup';
import { BALANCE } from './balance';
import type { ChallengeResult } from './challenge';
import { countRun } from './codex';
import type { SaveData } from './save';

// The weekly challenge (docs/live-ops.md "Challenges"): one run a week, Monday to Monday UTC, the
// same fixed loadout for everyone (the record's relic, monk, sutras and chapter, owned or not; no
// gear, training or revives). Any number of runs; the board keeps each player's best. A week with
// a finished run is noted in the save; once its ranks are final the next launch pays it: jade for
// taking part, more for the top half, the top tenth and the top three. Pure.

export interface WeeklyBalance {
  /** Jade for a week with a finished run, whatever its rank. */
  participation: number;
  /** Jade added for each tier (protocol weekTier): the top 50 %, the top 10 % and the top three. */
  tiers: number[];
}

/** A week with a finished run, kept until it is paid: its board, when it closes and the best waves cleared. */
export interface WeekEntry {
  id: string;
  board: string;
  end: number;
  best: number;
  /** On a stage (docs/yard-design.md section 9): the fastest clear in tenths of a simulated second, once there is one. */
  time?: number;
}

/** Weeks kept at once; an older unpaid one makes room (a player offline for two months). */
export const WEEKS_KEPT = 8;

/**
 * Where the weekly stands for this player: closed until chapter 1 is cleared (or, opened from a friend's link
 * to it, the first run is over), or on another engine version.
 */
export type WeeklyState = 'locked' | 'update' | 'open';

export function weeklyState(save: SaveData, c: Challenge, engine = ENGINE_VERSION, invited = false): WeeklyState {
  if (save.cleared < 1 && !(invited && save.firstRunDone)) return 'locked';
  return c.engine !== engine ? 'update' : 'open';
}

/**
 * The yards of a challenge played on a stage (docs/yard-design.md section 9), nothing on an open field. With the
 * record's 17 waves it is the engine's stageConfig, not imported here: the lobby loads without the simulation.
 */
export function stageSetup(c: Challenge): Pick<RunSetup, 'yard' | 'stage'> {
  return c.stage === undefined ? {} : { yard: 'five', stage: c.stage };
}

/** What a run of the weekly `c` is set up with: the record's whole loadout, seed, waves, stage and mutator, and nothing of the player's. */
export function weeklySetup(c: Challenge): RunSetup {
  const l = c.loadout!;
  return {
    chapter: l.chapter,
    waves: c.waves,
    revives: 0,
    relic: l.relic as RelicId,
    sutras: l.sutras as SutraId[],
    bonus: {},
    hard: false,
    monk: l.monk as MonkId,
    firstRun: false,
    seed: c.seed,
    mutator: mutatorOf(c.mutator),
    ...stageSetup(c),
  };
}

/** The player's week `id` in the save, if it has a finished run. */
export function weekOf(save: SaveData, id: string): WeekEntry | undefined {
  return save.weeks.find((w) => w.id === id);
}

/**
 * Settles a finished run of the weekly `c` on `board`: the week noted with its best waves (to pay
 * once it closes) and, on a stage, its fastest clear (`time`: this run's, null for a lost one), and the run
 * counted as a run (totals, the Codex). `before`: the best waves
 * before this run on this board, 0 for its first: an update mid-week opens a new board (one per
 * engine), where the best on the old one is not seen, so the week starts over on it.
 */
export function settleWeekly(save: SaveData, c: Challenge, board: string, run: ChallengeResult,
  time: number | null = null): { save: SaveData; before: number; beforeTime: number | null } {
  const found = weekOf(save, c.id);
  const old = found?.board === board ? found : undefined;
  const entry: WeekEntry = { id: c.id, board, end: c.end, best: Math.max(old?.best ?? 0, run.waves) };
  const fastest = c.stage === undefined ? null : fasterOf(old?.time, time);
  if (fastest !== null) entry.time = fastest;
  const weeks = [entry, ...save.weeks.filter((w) => w.id !== c.id)].slice(0, WEEKS_KEPT);
  return {
    save: { ...save, weeks, ...countRun(save, run) },
    before: old?.best ?? 0,
    beforeTime: old?.time ?? null,
  };
}

/** The faster of two clear times, either of which may be missing; null without any. */
export function fasterOf(a: number | null | undefined, b: number | null | undefined): number | null {
  return a == null ? b ?? null : b == null ? a : Math.min(a, b);
}

/** The noted weeks whose ranks are final at `now` (on the server's clock): closed, and past the late window. */
export function closedWeeks(save: SaveData, now: number): WeekEntry[] {
  return save.weeks.filter((w) => now >= w.end + LATE_MS);
}

/** A closed week as paid: its rank of `total` (0 when it has none: never sent, or no answer), tier and jade. */
export interface WeekClaim {
  week: WeekEntry;
  rank: number;
  total: number;
  tier: 0 | 1 | 2 | 3;
  jade: number;
}

/** What closed week `week` pays at `rank` of `total`: the participation jade, plus each tier reached. */
export function weekClaim(week: WeekEntry, rank: number, total: number): WeekClaim {
  const b = BALANCE.challenge.weekly;
  const tier = weekTier(rank, total);
  return { week, rank, total, tier, jade: b.participation + b.tiers.slice(0, tier).reduce((n, j) => n + j, 0) };
}

/** Pays a claim once: its jade added and its week gone from the save. */
export function claimWeek(save: SaveData, claim: WeekClaim): SaveData {
  if (!weekOf(save, claim.week.id)) return save;
  return { ...save, jade: save.jade + claim.jade, weeks: save.weeks.filter((w) => w.id !== claim.week.id) };
}

/** The save's weeks as read back: well-formed entries only, at most WEEKS_KEPT, one per week. */
export function parseWeeks(v: unknown): WeekEntry[] {
  if (!Array.isArray(v)) return [];
  const out: WeekEntry[] = [];
  for (const w of v as Partial<WeekEntry>[]) {
    if (!w || typeof w.id !== 'string' || !/^w\d{4}-\d{2}$/.test(w.id) || out.some((o) => o.id === w.id)) continue;
    if (typeof w.board !== 'string' || !CHALLENGE_BOARD.test(w.board) || !w.board.startsWith(`${w.id}-`)) continue;
    if (!Number.isSafeInteger(w.end) || !Number.isInteger(w.best) || (w.best as number) < 0 || (w.best as number) > BALANCE.waves) continue;
    const timed = Number.isSafeInteger(w.time) && (w.time as number) > 0 ? { time: w.time } : {};
    out.push({ id: w.id, board: w.board, end: w.end as number, best: w.best as number, ...timed });
  }
  return out.slice(0, WEEKS_KEPT);
}
