import type { RelicId } from '@hk/engine';
import { BALANCE, type Chest } from './balance';
import { codexOf, type EvolveId } from './codex';
import type { FoeId } from './foes';
import { addDrops, grantRelics, rollDrops, type Drop } from './gear';
import { noteMastery } from './mastery';
import type { SaveData } from './save';
import { hardStagesOpen, withChapters } from './stages';
import { trainingStats } from './training';
import { earnedSutras, newUnlocks, sutraBits, unlockedRelics, type Unlock } from './unlocks';
import type { Haul } from './haul';
import type { FirstGift } from './welcome';
import type { Tomorrow } from './tomorrow';

export { earnedSutras, unlockedRelics } from './unlocks';

// What a finished run pays and unlocks. Pure: takes a save (and, for the gear drops, a random
// source giving [0, 1)), returns a new one.

export interface RunResult {
  chapter: number;
  /** A hard mode run (docs/design.md "Hard mode"). */
  hard?: boolean;
  /** Waves fully cleared, 0..BALANCE.waves. */
  waves: number;
  /** The run's length (its config's waves, `runWaves`); the short first run is the one whose length `runWaves` gave it. */
  length?: number;
  /** Shrine offerings won in the run. */
  offerings?: number;
  /** Incense altars the run kept burning to their end (the engine's Ground.altars). */
  altars?: number;
  /** Waves of copper won (a trial) or spent (the merchant) at wayside sites (the engine's Variety.copper, engine 67). */
  wayside?: number;
  /** The waves the run's curses were taken on (the engine's Variety.curses). */
  curses?: number[];
  /** What the run evolved or awakened (codex.ts evolvedIn). */
  evolved?: EvolveId[];
  /** The enemies the run met (runWatch), for the Codex. */
  foes?: FoeId[];
  /** Enemies the run defeated, for the lifetime count (achievements.ts). */
  kills?: number;
  /** The hero went down and was revived. */
  revived?: boolean;
  /** The hero's lowest health over the run, percent (the engine's Player.lowest). */
  lowest?: number;
  /** The relic the run was played with: its waves count towards its mastery (mastery.ts). */
  relic?: RelicId;
}

interface ChestReward extends Chest {
  index: number;
}

/** A stage's run, as the results name it: its name ("8-3"), and the yards it went through. */
export interface StageNote {
  name: string;
  /** The yard it ended in, of how many (the hall among them), and how much of that yard was done (null: all). */
  n: number;
  total: number;
  done: number | null;
  /** The yards cleared, without the hall. */
  cleared: number;
}

export interface Reward {
  /** Copper for the waves cleared, the offerings and the altars, with training's bonus; the part a rewarded ad doubles. */
  copper: number;
  /** The offerings' share of `copper`. */
  offering: number;
  /** The incense altars' share of `copper`. */
  altar: number;
  /** The wayside sites' share of `copper`: negative when the merchant took more than the trials paid. */
  wayside: number;
  /** The curses' share of `copper`. */
  curses: number;
  /** Progress chests this run reached for the first time, waiting in the lobby (progressChests.ts). */
  chests: ChestReward[];
  xp: number;
  levelsGained: number;
  /** The chapter was cleared for the first time (on the run's track). */
  firstClear: boolean;
  /** The run's stars (`runStars`), 0 for a lost run, and the chapter's best before it. */
  stars: number;
  bestStars: number;
  /** The run won the chapter's third star and so opened its hard mode. */
  hardUnlocked: boolean;
  /** The run was hard mode. */
  hard: boolean;
  /** What the run unlocked: relics, sutras, monks to buy, gear tiers, star blessings (unlocks.ts). */
  unlocks: Unlock[];
  /** Evolutions done for the first time, now in the Codex; none while the Codex tab is still locked (it opens all new). */
  newCodex: EvolveId[];
  /**
   * The short first run (`runWaves`) was won: no clear and no stars, its chests paid, and the
   * results send the player on to the full chapter.
   */
  intro: boolean;
  /** No chapter was cleared before this run (it is the first clear or earlier): the results keep to the essentials. */
  newcomer: boolean;
  newBest: boolean;
  /** The chapter's best waves before this run (0 for a first try). */
  best: number;
  /** Gear the run dropped, already in the save. */
  drops: Drop[];
  /** The grit this lost run added (the new count), 0 if none. */
  grit: number;
  /** The wave of the chapter's next unclaimed progress chest, null with all of them claimed. */
  nextChest: number | null;
  /** A won run's time in tenths of a simulated second, and the chapter's best before it (0 for none), set after settling. */
  time?: { tenths: number; best: number } | null;
  /** The welcome gift the first run paid (welcome.ts afterRun), set after settling. */
  gift?: FirstGift | null;
  /** What tomorrow holds, once today's daily is played (tomorrow.ts), set after settling. */
  tomorrow?: Tomorrow | null;
  /** Lanterns the run added to a running lantern track, and a copper bounty's rate in percent, set after settling (events.ts eventRun). */
  lanterns?: number;
  bounty?: number;
  /** The stage the run played, in place of the wave it reached, set after settling. */
  stage?: StageNote | null;
  /** An ended lantern track's steps the run's first lanterns for a new one paid (events.ts eventRun's `carried`). */
  carried?: Haul | null;
}

/** Copper multiplier of a stage (`stage`): 1, 1.5, 2, ... */
export function chapterMul(stage: number): number {
  return 1 + BALANCE.copperChapterStep * (stage - 1);
}

/**
 * Where chapter `chapter` sits on the whole climb: its number on the normal track, BALANCE.hardStage
 * more in hard mode (a hard chapter is about as hard as the normal one that many chapters on).
 * Copper, chests and the gear tiers that drop grow along it.
 */
export function stage(chapter: number, hard = false): number {
  return hard ? chapter + BALANCE.hardStage : chapter;
}

/**
 * A run's stars (docs/design.md "Stars"): one for the clear, two without going down, three with
 * the health never under BALANCE.stars.lowest percent; none for a lost run.
 */
export function runStars(won: boolean, revived: boolean, lowest: number): number {
  if (!won) return 0;
  if (revived) return 1;
  return lowest >= BALANCE.stars.lowest ? 3 : 2;
}

/** Whether chapter `chapter` is cleared on the given track. */
export function isCleared(save: SaveData, chapter: number, hard = false): boolean {
  return hard ? (save.hardBest[chapter - 1] ?? 0) >= BALANCE.waves : save.cleared >= chapter;
}

/** A chapter's hard mode opens with three stars on its normal mode, or twelve on its five yard stages (stages.ts). */
export function hardOpenAt(save: SaveData, chapter: number): boolean {
  return (save.stars[chapter - 1] ?? 0) >= 3 || hardStagesOpen(save, chapter);
}

/** Hard chapters cleared, in any order. */
export function hardClears(save: SaveData): number {
  return save.hardBest.filter((b) => b >= BALANCE.waves).length;
}

/** What progress chest `index` holds at stage `at` (`stage`): its wave, copper grown along the climb, jade. */
export function chestPay(at: number, index: number): Chest {
  const c = BALANCE.chests[index];
  return { wave: c.wave, copper: Math.round(c.copper * chapterMul(at)), jade: c.jade };
}

/** One track's progress per chapter: best waves, claimed chests and stars, normal or hard. */
export function track(save: SaveData, hard: boolean): { best: number[]; chests: number[]; stars: number[] } {
  return hard
    ? { best: save.hardBest, chests: save.hardChests, stars: save.hardStars }
    : { best: save.best, chests: save.chests, stars: save.stars };
}

/** The first uncleared chapter (where grit gathers), or null with every chapter cleared. */
export function frontier(save: SaveData): number | null {
  return save.cleared < BALANCE.chapters ? save.cleared + 1 : null;
}

/** Whether chapter `chapter` of the given track is the frontier (hard mode never is). */
export function atFrontier(save: SaveData, chapter: number, hard: boolean): boolean {
  return !hard && frontier(save) === chapter;
}

export function copperPerWave(chapter: number): number {
  return Math.round(BALANCE.copperPerWave * chapterMul(chapter));
}

/**
 * A run's curse pay before training's bonus (docs/run-variety.md "Curses"): BALANCE.curseWavePercent of a
 * wave's copper for each wave cleared after each curse was taken (the wave it was taken on counts), all of
 * it at most BALANCE.curseCapPercent of the waves' own copper.
 */
export function cursePay(waves: number, taken: readonly number[], perWave: number): number {
  let n = 0;
  for (const w of taken) n += Math.max(0, waves - w + 1);
  const pay = Math.round((n * perWave * BALANCE.curseWavePercent) / 100);
  return Math.min(pay, Math.round((waves * perWave * BALANCE.curseCapPercent) / 100));
}

export function xpToNext(level: number): number {
  return BALANCE.levelXpBase + BALANCE.levelXpStep * (level - 1);
}

/**
 * The waves of a chapter run: the full chapter, but a new player's first run (chapter 1, normal)
 * ends on the first mid-boss (BALANCE.firstRun.waves), a first win in minutes that opens the
 * lobby. It is never a clear and never goes on a board (runEnd.ts `counted`); the next run is the
 * full chapter (docs/retention.md "A shorter first run"). A dev start past its end (?wave=35) plays the full chapter.
 */
export function runWaves(save: SaveData, chapter: number, hard: boolean, from = 1): number {
  const short = !save.firstRunDone && chapter === 1 && !hard && from <= BALANCE.firstRun.waves;
  return short ? BALANCE.firstRun.waves : BALANCE.waves;
}

/**
 * The wave whose clearing pays each progress chest: BALANCE.chests, but the short first run
 * (`first`) pays its first chest on BALANCE.firstRun.chestWave, the same chest only sooner, so
 * a new player's first reward comes in the first minutes (docs/retention.md "The first three minutes").
 */
export function chestWaves(first: boolean): number[] {
  return BALANCE.chests.map((c, k) => (first && k === 0 ? BALANCE.firstRun.chestWave : c.wave));
}

/** Pays the run into the save: copper, xp, best wave, chapter clear; the chests it reached wait in the lobby. */
export function settleRun(save: SaveData, run: RunResult, rand: () => number = Math.random): { save: SaveData; reward: Reward } {
  const i = run.chapter - 1;
  const hard = run.hard === true;
  const was = track(save, hard);
  const waves = Math.max(0, Math.min(BALANCE.waves, Math.floor(run.waves)));
  const at = stage(run.chapter, hard);
  const chests: ChestReward[] = [];
  let claimed = was.chests[i];
  // the short first run, played to its end or not
  const short = runWaves(save, run.chapter, hard);
  const first = short < BALANCE.waves && run.length === short;
  chestWaves(first).forEach((wave, index) => {
    const bit = 1 << index;
    if (waves >= wave && !(claimed & bit)) {
      claimed |= bit;
      chests.push({ index, ...chestPay(at, index), wave });
    }
  });
  const base = waves * copperPerWave(at);
  const more = 100 + (trainingStats(save).copper ?? 0);
  const offering = Math.round((base * BALANCE.offeringPercent * (run.offerings ?? 0) * more) / 10000);
  const altar = Math.round(((run.altars ?? 0) * BALANCE.altarWaves * copperPerWave(at) * more) / 100);
  const wayside = Math.round(((run.wayside ?? 0) * copperPerWave(at) * more) / 100);
  const curses = Math.round((cursePay(waves, run.curses ?? [], copperPerWave(at)) * more) / 100);
  // the merchant's price comes out of the run's copper, never below none
  const copper = Math.max(0, Math.round((base * more) / 100) + offering + altar + wayside + curses);

  const won = waves >= BALANCE.waves;
  // the short first run, played to its end: paid like the waves it cleared, but no clear, stars or grit
  const intro = !won && first && waves >= short;
  const firstClear = won && !isCleared(save, run.chapter, hard);
  const cleared = !hard && firstClear ? run.chapter : save.cleared;
  const stars = runStars(won, run.revived === true, run.lowest ?? 0);
  const bestStars = was.stars[i] ?? 0;
  const hardUnlocked = !hard && bestStars < 3 && stars >= 3;
  const relics = unlockedRelics({ ...save, cleared });
  const drops = rollDrops(at, waves, relics, !save.firstRunDone, rand);
  // a real try on the first uncleared chapter that fell short gives grit for the next ones
  const tried = !won && !intro && atFrontier(save, run.chapter, hard) && waves >= BALANCE.grit.minWaves && save.grit < BALANCE.grit.max;
  const grit = firstClear && !hard ? 0 : tried ? save.grit + 1 : save.grit;
  const best = was.best.map((b, k) => (k === i ? Math.max(b, waves) : b));
  const claimedAll = was.chests.map((c, k) => (k === i ? claimed : c));
  const starsAll = was.stars.map((v, k) => (k === i ? Math.max(v, stars) : v));
  const { save: next, ...counted } = creditRun(save, {
    ...save,
    // a first clear on the normal track moves the lobby on to the chapter it just unlocked
    chapter: !hard && firstClear ? Math.min(BALANCE.chapters, run.chapter + 1) : save.chapter,
    hard: !hard && firstClear ? false : save.hard,
    cleared,
    best: hard ? save.best : best,
    chests: hard ? save.chests : claimedAll,
    stars: hard ? save.stars : starsAll,
    hardBest: hard ? best : save.hardBest,
    hardChests: hard ? claimedAll : save.hardChests,
    hardStars: hard ? starsAll : save.hardStars,
    grit,
  }, run, { waves, copper, drops });
  const reward = {
    copper,
    offering,
    altar,
    wayside,
    curses,
    chests,
    xp: waves * BALANCE.xpPerWave,
    firstClear,
    intro,
    stars,
    bestStars,
    hardUnlocked,
    hard,
    ...counted,
    newBest: waves > was.best[i],
    best: was.best[i],
    drops,
    grit: tried ? grit : 0,
    nextChest: BALANCE.chests.find((_, k) => !(claimed & (1 << k)))?.wave ?? null,
  };
  return { save: next, reward };
}

/** What creditRun tells of the run for its reward. */
export type Counted = Pick<Reward, 'levelsGained' | 'unlocks' | 'newCodex' | 'newcomer'>;

/**
 * What every run of the climb counts, a chapter's and a stage's alike (stageSettle.ts): `paid` (the waves it
 * stands for, its copper and drops) and what it did, put into `now`, the save with the run's own clear,
 * chests and grit in it already; `was` is the save before the run, which the unlocks are told against.
 */
export function creditRun(was: SaveData, now: SaveData, run: Pick<RunResult, 'evolved' | 'foes' | 'kills' | 'relic'>,
  paid: { waves: number; copper: number; drops: readonly Drop[] }): Counted & { save: SaveData } {
  let level = was.level;
  let xp = was.xp + paid.waves * BALANCE.xpPerWave;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level++;
  }
  const next: SaveData = {
    ...now,
    firstRunDone: true,
    level,
    xp,
    copper: was.copper + paid.copper,
    runs: was.runs + 1,
    kills: was.kills + Math.max(0, Math.floor(run.kills ?? 0)),
    ...codexOf(was, run),
    gear: grantRelics(addDrops(was.gear, paid.drops), unlockedRelics(now)),
  };
  next.sutras = sutraBits(earnedSutras(next));
  if (run.relic) ({ mastery: next.mastery, jade: next.jade } = noteMastery(next, run.relic, paid.waves));
  return {
    save: withChapters(next),
    levelsGained: level - was.level,
    unlocks: newUnlocks(was, next),
    newCodex: tabLock(next, 'codex') ? [] : next.codex.filter((id) => !was.codex.includes(id)),
    newcomer: was.cleared === 0,
  };
}

/** The rewarded ad on the results screen pays the run's copper a second time. */
export function doubleCopper(save: SaveData, reward: Pick<Reward, 'copper'>): SaveData {
  return { ...save, copper: save.copper + reward.copper };
}

export type Tab = 'shop' | 'gear' | 'play' | 'train' | 'codex';
export const TABS: readonly Tab[] = ['shop', 'gear', 'play', 'train', 'codex'];

export type Lock = { kind: 'firstRun' } | { kind: 'level'; level: number } | { kind: 'chapter'; n: number };

/** What still keeps a lobby tab closed, or null when it is open (docs/design.md "Flow"). */
export function tabLock(save: SaveData, tab: Tab): Lock | null {
  const u = BALANCE.unlocks;
  switch (tab) {
    case 'play':
    case 'shop':
      return null;
    case 'gear':
      return save.firstRunDone ? null : { kind: 'firstRun' };
    case 'train':
      if (!save.firstRunDone) return { kind: 'firstRun' };
      return save.level >= u.trainLevel ? null : { kind: 'level', level: u.trainLevel };
    case 'codex':
      return save.cleared >= u.codexChapter ? null : { kind: 'chapter', n: u.codexChapter };
  }
}

/** The tab is open but the player has never looked at it (Play is always seen). */
export function tabNew(save: SaveData, tab: Tab): boolean {
  return tab !== 'play' && !tabLock(save, tab) && !(save.seen & (1 << TABS.indexOf(tab)));
}

export function seeTab(save: SaveData, tab: Tab): SaveData {
  const bit = 1 << TABS.indexOf(tab);
  return save.seen & bit ? save : { ...save, seen: save.seen | bit };
}

/** The highest cleared stage (`stage`, a hard clear counting on), at least 1: what patrol and the shop pay by. */
export function bestChapter(save: SaveData): number {
  let best = Math.max(1, save.cleared);
  save.hardBest.forEach((b, i) => {
    if (b >= BALANCE.waves) best = Math.max(best, stage(i + 1, true));
  });
  return best;
}

/** Chapters the player may start: every cleared one and the first uncleared one (hard mode where open). */
export function playableChapters(save: SaveData): number {
  return Math.min(BALANCE.chapters, save.cleared + 1);
}

/** The lobby's card switches the shown chapter between its normal and hard mode. */
export function chooseTrack(save: SaveData, hard: boolean): SaveData {
  if (hard && !hardOpenAt(save, save.chapter)) return save;
  return { ...save, hard, arena: false };
}

/** The lobby's card shows another chapter, in hard mode only where that is open. */
export function selectChapter(save: SaveData, chapter: number): SaveData {
  if (chapter < 1 || chapter > playableChapters(save)) return save;
  return { ...save, chapter, hard: save.hard && hardOpenAt(save, chapter), arena: false };
}
