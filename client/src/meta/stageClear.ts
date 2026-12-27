import { BALANCE } from './balance';
import { grantRelics } from './gear';
import type { Haul } from './haul';
import { openProgressChest } from './progressChests';
import type { SaveData } from './save';
import { hardStagesOpen, stageChestWaiting, stageNumber, stageTrack, withChapters, type StageTrack } from './stages';
import { earnedSutras, newUnlocks, sutraBits, unlockedRelics, type Unlock } from './unlocks';

// A yard stage won (docs/yard-design.md section 9): its stars and time go into the stage track, and what
// that is worth on the open field into the chapter fields, which the lobby and the unlocks still read.
// What the stage pays (copper, xp, drops, grit) is not here: meta/stageSettle.ts puts the two together.
// Its chest is paid here alone, by the tap on the lobby's path (openStageChest).

const PER = BALANCE.stages.perChapter;

/** A won run of a stage. */
export interface StageClear {
  chapter: number;
  /** The stage in its chapter, 1 to 5. */
  stage: number;
  hard: boolean;
  /** progress.ts runStars: 1 to 3. */
  stars: number;
  /** The run's time in tenths of a simulated second. */
  tenths: number;
}

const set = (list: readonly number[], i: number, v: number) => list.map((old, k) => (k === i ? v : old));

/** One mode's chapter fields. */
interface Chapters {
  best: number[];
  stars: number[];
  chests: number[];
  opened: number[];
}

/**
 * The chapter fields with what the stages show in them, never less than they had: a chapter's stages cleared
 * in a row are its wave 10, 20, ... reached, and all five its clear, with the stars of its weakest stage
 * (readStages gives a cleared chapter's stars to each of its stages, so more would grow on every read).
 */
function raised(had: Chapters, t: StageTrack): Chapters {
  const each = (list: number[], of: (old: number, stars: number[], c: number) => number) =>
    list.map((old, c) => of(old, t.stars.slice(c * PER, (c + 1) * PER), c));
  const chests = each(had.chests, (old, stars) => stars.reduce((bits, s, k) => (s ? bits | (1 << k) : bits), old));
  return {
    chests,
    best: each(had.best, (old, stars) => {
      const row = stars.includes(0) ? stars.indexOf(0) : PER;
      return row ? Math.max(old, BALANCE.chests[row - 1].wave) : old;
    }),
    stars: each(had.stars, (old, stars) => Math.max(old, Math.min(...stars))),
    // only a chest that was reached can have been opened
    opened: each(had.opened, (old, _, c) => old | (t.claimed[c] & chests[c])),
  };
}

/** The save with its stages carried into its chapter fields: the other way round from withChapters. */
function toChapters(save: SaveData): SaveData {
  const n = raised(save, save.stages);
  const h = raised({ best: save.hardBest, stars: save.hardStars, chests: save.hardChests, opened: save.hardOpened }, save.hardStages);
  let { cleared } = save;
  while (cleared < BALANCE.chapters && n.stars[cleared]) cleared++;
  // a normal chapter past the first uncleared one keeps no stars
  const stars = n.stars.map((s, c) => (c < cleared ? s : 0));
  return withChapters({ ...save, ...n, stars, cleared, hardBest: h.best, hardStars: h.stars, hardChests: h.chests, hardOpened: h.opened });
}

/** Saves a won stage, and says what it opened: `opens` is anything new, hard mode included. */
export function clearStage(save: SaveData, run: StageClear): { save: SaveData; unlocks: Unlock[]; opens: boolean } {
  const i = stageNumber(run.chapter, run.stage) - 1;
  const t = stageTrack(save, run.hard);
  const time = Math.max(0, Math.floor(run.tenths));
  const track: StageTrack = { ...t, stars: set(t.stars, i, Math.max(t.stars[i], run.stars)),
    times: set(t.times, i, t.times[i] && time ? Math.min(t.times[i], time) : t.times[i] || time) };
  const next = toChapters({ ...save, firstRunDone: true, [run.hard ? 'hardStages' : 'stages']: track });
  if (next.cleared > save.cleared) {
    // as on the open field (settleRun): a first clear moves the lobby on to the chapter it unlocked
    next.chapter = Math.min(BALANCE.chapters, next.cleared + 1);
    next.hard = false;
    next.gear = grantRelics(next.gear, unlockedRelics(next));
  }
  next.sutras = sutraBits(earnedSutras(next));
  const unlocks = newUnlocks(save, next);
  return { save: next, unlocks, opens: unlocks.length > 0 || (!hardStagesOpen(save, run.chapter) && hardStagesOpen(next, run.chapter)) };
}

/**
 * Opens stage `n`'s waiting chest and pays it, or null when it is not waiting: the open field's chest of the same number,
 * paid once between the two.
 */
export function openStageChest(save: SaveData, n: number, hard: boolean): { save: SaveData; haul: Haul } | null {
  if (!stageChestWaiting(save, n, hard)) return null;
  const chapter = Math.ceil(n / PER);
  return openProgressChest(toChapters(save), chapter, hard, n - stageNumber(chapter, 1));
}

/** How many stage chests wait on one track over chapters `from` to `to` (both included), for the lobby's arrows and track buttons. */
export function stageChestsIn(save: SaveData, hard: boolean, from = 1, to: number = BALANCE.chapters): number {
  let count = 0;
  for (let n = stageNumber(Math.max(1, from), 1); n <= stageNumber(Math.min(to, BALANCE.chapters), PER); n++) {
    if (stageChestWaiting(save, n, hard)) count++;
  }
  return count;
}
