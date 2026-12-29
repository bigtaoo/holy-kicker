import { boardSuffix, type Game } from './game';
import type { Host, ReplayWire } from './protocol';
import type { StageFields } from './stageWire';

// The leaderboards on the wire: a finished run sent, where it ranks, a board's rows and the
// players' names on them. Re-exported by protocol.ts so the client reads it as @hk/protocol.

/** A finished chapter, stage, arena or endless yard run sent to the leaderboard. */
export interface RunEntry extends StageFields {
  install: string;
  host: Host;
  build: string;
  /** The game the run was played in: each has its own boards (boardId). */
  game?: Game;
  chapter: number;
  hard: boolean;
  won: boolean;
  /** The wave reached (the last one when won). */
  wave: number;
  /** Seconds played, to a tenth (simulated time, so pauses and ads do not count). */
  tenths: number;
  level: number;
  kills: number;
  monk: string;
  relic: string;
  /** An arena run (chapter 1's horde inside walls, endless): on the arena's board, ranked by waves, then time survived. */
  arena?: boolean;
  /** A run in the endless yard (docs/yard.md), which stands in the arena's place: ranked as the arena's are, on its own board. */
  endless?: boolean;
  /** The portal account's name (CrazyGames only), or the player's dice name; see NameEntry. */
  name?: string;
  dice?: number;
  /**
   * Set by the server, never sent: `cap`, a run no cloud save vouched for whose stats come near
   * what any save can reach (owned.ts nearCap), for the operator to look at. Boards do not show it.
   */
  flag?: 'cap';
}

/**
 * What POST /v1/runs takes: the run and, when the client has one, its replay from the first wave.
 * A new best counts on its board only once the server has re-simulated it with that replay.
 */
export interface RunPost extends RunEntry {
  replay?: ReplayWire | null;
  /** The restore code of the cloud save the client synced just before sending: its loadout is checked against it (owned.ts). */
  cloud?: string;
}

/**
 * What POST /v1/runs answers: the board, where the run places among the shown rows (provisional until
 * verified), and what was done with it.
 */
export interface RunReply {
  board: string;
  rank: number;
  /** A new best for the install. */
  best: boolean;
  /**
   * `pending`: kept, shown once re-simulated; `lower`: no better than the install's best; `unverified`: a
   * better run with no replay the server can check, not kept; `unranked`: a stage run no board takes
   * (a lost one or one of stages 1 to 4, stageWire.ts ranks), not kept, with `board` '' and `rank` 0.
   */
  status: 'pending' | 'lower' | 'unverified' | 'unranked';
  tag: string;
}

/** A board's id: the chapter, the mode and, for a game but the first, the game (`c3h-corgi`). */
export function boardId(chapter: number, hard: boolean, game?: Game, arena = false): string {
  return arena ? `arena${boardSuffix(game)}` : `c${chapter}${hard ? 'h' : ''}${boardSuffix(game)}`;
}

/**
 * The board of a chapter's stages (`s3h-corgi`): the clear times of its last one, apart from the open
 * field's board of that chapter and mode.
 */
export function stageBoardId(chapter: number, hard: boolean, game?: Game): string {
  return `s${chapter}${hard ? 'h' : ''}${boardSuffix(game)}`;
}

/** The endless yard's board (`endless-corgi`), apart from the arena's: another field, so its scores do not compare. */
export function endlessBoardId(game?: Game): string {
  return `endless${boardSuffix(game)}`;
}

/** The board a run goes on: its chapter and mode's, that of the chapter's stages, the arena's or the endless yard's. */
export function runBoard(r: Pick<RunEntry, 'chapter' | 'hard' | 'game' | 'arena' | 'endless' | 'stage'>): string {
  if (r.endless) return endlessBoardId(r.game);
  if (r.stage !== undefined) return stageBoardId(r.chapter, r.hard, r.game);
  return boardId(r.chapter, r.hard, r.game, r.arena === true);
}

/**
 * What a run ranks by, higher is better: a win beats any loss, then further waves, then less
 * time (so the stage boards, whose runs are all won on one wave, go by clear time); an arena or
 * endless yard run (never won) further waves, then more time. One integer so the database
 * sorts on a single indexed field.
 */
export function runScore(r: Pick<RunEntry, 'won' | 'wave' | 'tenths' | 'arena' | 'endless'>): number {
  const tenths = Math.min(999_999, Math.max(0, r.tenths));
  if (r.arena || r.endless) return r.wave * 1e6 + tenths;
  return (r.won ? 1 : 0) * 1e9 + r.wave * 1e6 + (999_999 - tenths);
}

/** One row of a board as the server sends it. `tag` stands for the install without revealing it. */
export interface BoardRow {
  rank: number;
  tag: string;
  /** The portal account's name, else '' and the dice name (0: none, the client makes one from the tag). */
  name: string;
  dice: number;
  won: boolean;
  wave: number;
  tenths: number;
  level: number;
  monk: string;
  relic: string;
  /** Last week's weekly challenge tier (challengeWire.ts weekTier), worn as a mark beside the name; absent for none. */
  mark?: number;
}

export interface BoardReply {
  board: string;
  total: number;
  rows: BoardRow[];
  /** The asking install's own row, when it has one. */
  mine: BoardRow | null;
  /** The asking install's run not on the board: one waiting for its check, or its latest better run refused by it. */
  own?: 'pending' | 'refused';
}

/**
 * A player's name on the boards (`POST /v1/name`, and with every run). Nobody types one: a
 * player signed in to a portal account goes by its name (`name`, CrazyGames only, whose names
 * the portal already moderates); everyone else by a dice name (`dice`), a word pair and a number
 * rolled from the string tables' lists, so each viewer reads it in their own language and there
 * is no player-made text to moderate. The reply is `{ ok: true }`.
 */
export interface NameEntry {
  install: string;
  host: Host;
  name?: string;
  dice?: number;
}

/** A name as the boards keep it: a portal account's, or a dice name. */
export type BoardName = { name: string } | { dice: number };

/** Words a side in the string tables' name lists (`board.adjs` / `board.nouns`), and the numbers after them. */
export const DICE = { words: 16, numMin: 10, numMax: 99 } as const;
const PAIRS = DICE.words * DICE.words;

/** A dice name packed into one integer: 1 + adjective + 16 × noun + 256 × (number − 10). */
export function packDice(adj: number, noun: number, num: number): number {
  return 1 + adj + DICE.words * noun + PAIRS * (num - DICE.numMin);
}

export function unpackDice(dice: number): { adj: number; noun: number; num: number } | null {
  if (!isDice(dice)) return null;
  const d = dice - 1;
  return { adj: d % DICE.words, noun: Math.floor(d / DICE.words) % DICE.words, num: DICE.numMin + Math.floor(d / PAIRS) };
}

export function isDice(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= PAIRS * (DICE.numMax - DICE.numMin + 1);
}

/** A new dice name, from a random source in [0, 1). */
export function rollDice(random: () => number): number {
  const pick = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  return packDice(pick(DICE.words), pick(DICE.words), DICE.numMin + pick(DICE.numMax - DICE.numMin + 1));
}
