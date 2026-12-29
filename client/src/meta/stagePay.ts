import { BALANCE } from './balance';
import { rollDrops, type Drop } from './gear';
import { chestPay, copperPerWave, runStars, stage as climb } from './progress';
import type { SaveData } from './save';
import { trainingStats } from './training';
import { unlockedRelics } from './unlocks';

// What a run of a stage pays (docs/yard-design.md "Meta progress"). A minute of a stage is worth a minute of
// a chapter run: a cleared yard, the hall among them, pays the copper, experience, mastery and drops of
// BALANCE.stages.yardWaves waves, so a stage of five pays a chapter's twenty in the time of twenty.

/** The yards of a stage and its hall. */
export const YARDS = 5;

export interface StageResult {
  chapter: number;
  /** 1 to BALANCE.stages.perChapter. */
  stage: number;
  hard: boolean;
  won: boolean;
  /** The yards cleared, the hall among them. */
  yards: number;
  /** His lowest health, in percent, and whether he went down and got up again. */
  lowest: number;
  revived: boolean;
  /** The stage had not been cleared before (on this track). */
  fresh: boolean;
  /** Waves of copper the doors paid (Coin, Bell, Stele, the altar's mark), less what the Merchant took (the engine's Variety.copper). */
  wayside?: number;
}

export interface StagePay {
  /** The waves of a chapter run it counts as: for experience, the relic's mastery and the tasks. */
  waves: number;
  copper: number;
  /** The doors' share of `copper`: negative when the Merchant took more than they paid. */
  wayside: number;
  xp: number;
  stars: number;
  /** The stage's chest, on its first clear: what waits on the lobby's path, whose tap pays it (stageClear.ts openStageChest). */
  chest: { copper: number; jade: number } | null;
  drops: Drop[];
  /** Whether the loss got far enough to add to the grit (only on the first uncleared stage: stageSettle.ts). */
  grit: boolean;
}

/** What `run` pays the player of `save`; `rand` gives [0, 1) for the drops. */
export function stagePay(save: SaveData, run: StageResult, rand: () => number): StagePay {
  const { perChapter, yardWaves, gritYards } = BALANCE.stages;
  const at = climb(run.chapter, run.hard);
  const waves = Math.min(Math.max(Math.floor(run.yards), 0), YARDS) * yardWaves;
  const more = 100 + (trainingStats(save).copper ?? 0);
  const pays = (n: number) => Math.round((n * copperPerWave(at) * more) / 100);
  const wayside = pays(run.wayside ?? 0);
  const { copper, jade } = chestPay(at, run.stage - 1);
  // a chapter's last stage always drops something, and so does a new player's first run
  const sure = (run.won && run.stage === perChapter) || !save.firstRunDone;
  return {
    waves,
    // the Merchant's price comes out of the run's copper, never below none, as in a chapter run
    copper: Math.max(0, pays(waves) + wayside),
    wayside,
    xp: waves * BALANCE.xpPerWave,
    stars: runStars(run.won, run.revived, run.lowest),
    chest: run.won && run.fresh ? { copper, jade } : null,
    drops: rollDrops(at, waves, unlockedRelics(save), sure, rand),
    grit: !run.won && run.yards >= gritYards,
  };
}
