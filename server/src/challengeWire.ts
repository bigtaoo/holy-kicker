import { BOARD_SUFFIX, boardSuffix, type Game } from './game';
import type { BoardReply, ReplayWire, RunEntry } from './protocol';
import { STAGES } from './stageWire';

// The challenges' wire format (docs/live-ops.md "Challenges"), re-exported by protocol.ts so the
// client reads it as @hk/protocol. Pure, like the rest of the protocol.

export const CHALLENGE_KINDS = ['daily', 'weekly'] as const;
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

/** A weekly challenge's fixed run: the same relic, monk, sutras and chapter for everyone, no gear. */
export interface ChallengeLoadout {
  relic: string;
  monk: string;
  sutras: string[];
  chapter: number;
}

/**
 * A challenge as `GET /v1/challenge` lists it; the client builds its run from this alone.
 * Ids: `d20261019` for a UTC day, `w2026-43` for an ISO week.
 */
export interface Challenge {
  id: string;
  kind: ChallengeKind;
  /** When it opens and closes (ms, UTC). */
  start: number;
  end: number;
  seed: number;
  /** The chapter played: the same for everyone, or 'furthest', each player's furthest unlocked one. */
  chapter: number | 'furthest';
  /**
   * The stage of the chapter it is played on (docs/yard-design.md): walled yards and `waves` 17. None:
   * an open field, as every challenge a client that names no engine is listed (STAGE_CHALLENGES_FROM).
   */
  stage?: number;
  /** Waves the run plays, a win on the last: 20 or the chapter's full 50 on an open field, a stage's 17. */
  waves: number;
  /** The run's mutator (RunConfig.mutator, engine/mutators.ts), null for none. */
  mutator: string | null;
  /** The weekly's fixed loadout; null when players bring their own (the daily). */
  loadout: ChallengeLoadout | null;
  /** The ENGINE_VERSION runs are verified with: a client on another one shows "update to play". */
  engine: number;
}

/**
 * `GET /v1/challenge?engine=<ENGINE_VERSION>`: the open challenges in the form that engine's clients play
 * (no engine named: open fields), and the server's clock to count their time left from.
 */
export interface ChallengeList {
  now: number;
  challenges: Challenge[];
}

/** `POST /v1/challenge/runs`: a finished challenge run with its replay, which the server re-simulates. */
export interface ChallengeRun {
  challenge: string;
  run: RunEntry;
  replay: ReplayWire;
  /** As RunPost's: the cloud save the daily's loadout is checked against. */
  cloud?: string;
}

/**
 * The reply to a challenge run. `pending`: it would rank in the board's top RESIM_TOP, so it
 * enters once re-simulated; `ranked`: on the board on the plausibility check alone; `repeat`:
 * the install already sent its run for this daily (the first counts); `lower`: a weekly run no
 * better than the install's best this week, which stands. `rank` is the place the install's run
 * holds, or will hold once verified, of `total`.
 */
export interface ChallengeRunReply {
  board: string;
  status: 'pending' | 'ranked' | 'repeat' | 'lower';
  rank: number;
  total: number;
  tag: string;
}

/**
 * A challenge board (`GET /v1/challenge/boards/<board>`); `pending` when `mine` waits for its
 * check. A weekly board also lists its top WATCH_TOP verified runs' pick timelines, and whether
 * their replay can be watched (`GET /v1/challenge/boards/<board>/replays/<tag>`).
 */
export interface ChallengeBoardReply extends BoardReply {
  pending: boolean;
  top?: TopRun[];
}

/** One of a weekly board's top runs: its pick timeline, and whether its replay is kept to watch. */
export interface TopRun {
  tag: string;
  picks: PickWire[];
  replay: boolean;
}

/**
 * One level-up or shrine of a re-simulated run, for the pick timeline: the tick and wave it came
 * on, the cards offered (`kind:id`, evolutions as `evolve:<id>`) and the index of the one taken.
 */
export interface PickWire {
  tick: number;
  wave: number;
  offered: string[];
  took: number;
}

/** Runs that would rank this high are re-simulated before they enter a board. */
export const RESIM_TOP = 100;
/** A weekly board's top this many runs publish their pick timeline and replay. */
export const WATCH_TOP = 3;

/** A challenge board: one per challenge, engine version, chapter and game (game.ts boardSuffix). */
export function challengeBoardId(challenge: string, engine: number, chapter: number, game?: Game): string {
  return `${challenge}-e${engine}-c${chapter}${boardSuffix(game)}`;
}

export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;
/** A run that ends this long after its challenge closed still counts (it began before the close); a week's ranks are final after it. */
export const LATE_MS = 2 * 3600 * 1000;

/** The UTC day of `ms` as the number YYYYMMDD. */
export function ymdOf(ms: number): number {
  const d = new Date(ms);
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/** A day's seed: its date mixed into 1..2^31-2, so neighbouring days share nothing (the client makes the same daily up offline). */
export function dailySeed(ymd: number): number {
  let h = Math.imul(ymd ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return 1 + ((h >>> 0) % 0x7ffffffe);
}

/**
 * The release switch of the stage challenges, the server's and the client's one: the first ENGINE_VERSION whose
 * clients play them; null: none does, and every client is listed open fields and makes one up offline. Set it to
 * the new ENGINE_VERSION in the very push that raises it (server/README.md "Stage challenges"): boards are per
 * engine, so on one engine a board must never have held the other form.
 */
export const STAGE_CHALLENGES_FROM: number | null = null;

/** Whether a client on `engine` (null: it named none) gets the stage form from a server on `served`. */
export function stageForm(engine: number | null, served: number, from: number | null = STAGE_CHALLENGES_FROM): boolean {
  return from !== null && engine !== null && engine >= from && served >= from;
}

/** An open-field daily's waves. */
export const DAILY_WAVES = 20;
/** The stage a stage daily plays of each player's furthest chapter: its first mid-boss. */
export const DAILY_STAGE = 2;
/** The stage a stage weekly plays: the chapter's last, its boss. */
export const WEEKLY_STAGE = STAGES.count;

/**
 * The daily of the UTC day `ms` falls on, for `engine`, whose mutators (MUTATOR_IDS) take turns a
 * day each: the server lists it (challenge.ts) and the client makes the same one up offline.
 * `stages`: on DAILY_STAGE instead of the open field, the same day, seed and mutator.
 */
export function dailyChallenge(ms: number, engine: number, mutators: readonly string[], stages = false): Challenge {
  const start = Math.floor(ms / DAY_MS) * DAY_MS;
  const ymd = ymdOf(start);
  const mutator = mutators[Math.floor(start / DAY_MS) % mutators.length];
  return { id: `d${ymd}`, kind: 'daily', start, end: start + DAY_MS, seed: dailySeed(ymd), chapter: 'furthest',
    ...(stages ? { stage: DAILY_STAGE, waves: STAGES.waves } : { waves: DAILY_WAVES }), mutator, loadout: null, engine };
}

/** Monday 00:00 UTC of the week `ms` falls in (1970-01-01 was a Thursday). */
export function weekStart(ms: number): number {
  return Math.floor((ms + 3 * DAY_MS) / WEEK_MS) * WEEK_MS - 3 * DAY_MS;
}

/** The ISO week of `ms` as `w2026-43`: the year of its Thursday, and which Thursday of that year it is. */
export function weekIdOf(ms: number): string {
  const thursday = weekStart(ms) + 3 * DAY_MS;
  const year = new Date(thursday).getUTCFullYear();
  const n = Math.floor((thursday - Date.UTC(year, 0, 1)) / WEEK_MS) + 1;
  return `w${year}-${String(n).padStart(2, '0')}`;
}

/** The seed of the week `id` names: the open field's, and the stage's but for the weeks in STAGE_SEEDS. */
export function weeklySeed(id: string): number {
  return dailySeed(0x40000000 + Number(id.slice(1, 5)) * 100 + Number(id.slice(6)));
}

/**
 * The stage weeklies' loadouts, one a week in this order, then from the top again (stageWeekly). Picked by bots without
 * gear on the chapters' boss stages (docs/live-ops.md "As stages"): each won at least a quarter of its runs, on
 * seeds of the measurement's own, not on any week's. Once stages are live an edit here also changes the running
 * week's record and the closed ones', and another length moves every week to another entry.
 */
export const STAGE_WEEKLIES: readonly Readonly<ChallengeLoadout>[] = [
  { relic: 'fish', monk: 'fat', sutras: ['lotus', 'roar', 'focus'], chapter: 1 },
  { relic: 'fish', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 2 },
  { relic: 'beads', monk: 'novice', sutras: ['lotus', 'roar', 'focus'], chapter: 1 },
  { relic: 'staff', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 3 },
  { relic: 'ball', monk: 'fat', sutras: ['halo', 'roar', 'focus'], chapter: 1 },
  { relic: 'bowl', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 2 },
  { relic: 'staff', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 2 },
  { relic: 'staff', monk: 'novice', sutras: ['lotus', 'roar', 'focus'], chapter: 1 },
  { relic: 'bowl', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 3 },
  { relic: 'staff', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 4 },
];

/**
 * The stage weeklies' own seeds, for the weeks whose weeklySeed neither the skilled nor the human bot wins on both
 * screens: everyone plays the one seed. Any other week keeps its weeklySeed, and the open field never reads this.
 * `node build/stageWeeks.mjs` plays the weeks and finds a seed for one that needs it (docs/live-ops.md "As stages"); a
 * seed holds for its week's loadout alone.
 */
export const STAGE_SEEDS: Readonly<Record<string, number>> = {
  'w2027-01': 50018,
  'w2027-02': 50005,
  'w2027-04': 50017,
  'w2027-05': 50044,
  'w2027-06': 50000,
  'w2027-10': 50035,
  'w2027-12': 50007,
  'w2027-14': 50024,
  'w2027-15': 50010,
  'w2027-17': 50012,
  'w2027-18': 50011,
  'w2027-19': 50045,
};

/**
 * The stage weekly of the week `ms` falls in, for `engine`: the server lists it, unless the week was picked by hand
 * (weeklies.ts), and the client makes the same one up for ?challenge.
 */
export function stageWeekly(ms: number, engine: number): Challenge {
  const start = weekStart(ms);
  const id = weekIdOf(start);
  const pick = STAGE_WEEKLIES[Math.floor((start + 3 * DAY_MS) / WEEK_MS) % STAGE_WEEKLIES.length];
  const loadout = { ...pick, sutras: [...pick.sutras] };
  return { id, kind: 'weekly', start, end: start + WEEK_MS, seed: STAGE_SEEDS[id] ?? weeklySeed(id), chapter: loadout.chapter,
    stage: WEEKLY_STAGE, waves: STAGES.waves, mutator: null, loadout, engine };
}

export const CHALLENGE_ID = /^(d\d{8}|w\d{4}-\d{2})$/;
export const CHALLENGE_BOARD = new RegExp(String.raw`^(d\d{8}|w\d{4}-\d{2})-e\d{1,6}-c[1-9]\d?${BOARD_SUFFIX}$`);

/** "Top N %": the share of the board at or above `rank`, rounded up, at least 1. */
export function topPercent(rank: number, total: number): number {
  if (rank < 1 || total < 1) return 100;
  return Math.max(1, Math.min(100, Math.ceil((rank * 100) / total)));
}

/**
 * A weekly rank's tier, for its reward and the mark beside the name the next week: 3 for the top
 * WATCH_TOP, 2 for the top 10 %, 1 for the top 50 %, else 0.
 */
export function weekTier(rank: number, total: number): 0 | 1 | 2 | 3 {
  if (rank < 1 || total < 1 || rank > total) return 0;
  if (rank <= WATCH_TOP) return 3;
  if (rank * 10 <= total) return 2;
  return rank * 2 <= total ? 1 : 0;
}
