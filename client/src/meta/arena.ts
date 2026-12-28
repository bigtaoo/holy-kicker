import { BALANCE } from './balance';
import { countRun } from './codex';
import type { SaveData } from './save';

// The arena (docs/design.md "Arena"): a lobby mode of its own, open once chapter 1 is cleared. One
// endless run inside walls (the engine's arena.ts), the horde coming in through gates; it lasts until
// the hero falls, with no revive, and pays copper for the minutes survived. Its best is a board of its
// own. No chests, stars, chapter progress or grit: the same field for everyone, for co-op later.
// Once the yard stages are live the same button plays the endless yard instead (docs/yard.md "The endless yard",
// the engine's endless.ts; arenaRun.ts), with a best and a board of its own: its waves are not the arena's.

export interface ArenaBalance {
  /** Chapters cleared before the arena opens. */
  unlockCleared: number;
  /** Copper per minute survived (simulated time), up to copperCap. */
  copperPerMinute: number;
  copperCap: number;
}

/** An arena run's score: further waves, then longer survived (tenths of a simulated second). */
export interface ArenaScore {
  waves: number;
  tenths: number;
}

/** Whether the lobby offers the arena. */
export function arenaOpen(save: SaveData): boolean {
  return save.cleared >= BALANCE.arena.unlockCleared;
}

/** Which field's best is kept where. */
function bestKey(endless: boolean): 'endlessBest' | 'arenaBest' {
  return endless ? 'endlessBest' : 'arenaBest';
}

/** Copper for `tenths` survived. */
export function arenaCopper(tenths: number): number {
  const { copperPerMinute, copperCap } = BALANCE.arena;
  return Math.min(copperCap, Math.floor((Math.max(0, tenths) * copperPerMinute) / 600));
}

/** Whether `a` beats `b`. */
export function arenaBetter(a: ArenaScore, b: ArenaScore): boolean {
  return a.waves > b.waves || (a.waves === b.waves && a.tenths > b.tenths);
}

export interface ArenaReward {
  copper: number;
  /** The best before this run, and whether this run beat it. */
  before: ArenaScore;
  newBest: boolean;
}

/**
 * Pays an ended arena run (`endless`: on the endless yard), which reached `run.waves` waves in `run.tenths`, keeps that field's best, and
 * counts the run (its kills, its evolutions).
 */
export function settleArena(save: SaveData, run: ArenaScore & { kills: number; evolved?: readonly string[]; foes?: readonly string[] },
  endless = false): { save: SaveData; reward: ArenaReward } {
  const copper = arenaCopper(run.tenths);
  const key = bestKey(endless);
  const before = save[key];
  const newBest = arenaBetter(run, before);
  return {
    save: { ...save, copper: save.copper + copper, ...countRun(save, run),
      [key]: newBest ? { waves: run.waves, tenths: run.tenths } : before },
    reward: { copper, before, newBest },
  };
}

/** The lobby's card switches to the arena, where it is open. */
export function chooseArena(save: SaveData): SaveData {
  return arenaOpen(save) ? { ...save, arena: true } : save;
}

/** Whether the lobby's card shows the arena. */
export function showsArena(save: SaveData): boolean {
  return save.arena && arenaOpen(save);
}
