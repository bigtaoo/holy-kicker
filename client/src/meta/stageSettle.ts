import { BALANCE } from './balance';
import { loadout, type Loadout } from './loadout';
import { chestPay, creditRun, isCleared, stage as climb, type Reward, type RunResult } from './progress';
import type { SaveData } from './save';
import { clearStage } from './stageClear';
import { stagePay, YARDS } from './stagePay';
import { firstUncleared, hardStagesOpen, stageChestWaiting, stageCleared, stageNumber, stageTrack } from './stages';

// What a finished stage pays and unlocks, won or lost: `settleRun`'s counterpart for a stage, which
// counts the run the same way (progress.ts creditRun) and puts the pay (stagePay.ts), the clear
// (stageClear.ts) and the grit into one save. A first clear's chest is only set waiting here: the
// tap on the lobby's path is what pays it (stageClear.ts openStageChest). Pure.

/** A stage of the path: a chapter's stage on a track. */
export interface StageAt {
  chapter: number;
  /** The stage in its chapter, from 1. */
  stage: number;
  hard?: boolean;
}

/** A finished stage, as the run left it. */
export interface StageRun extends StageAt, Pick<RunResult, 'evolved' | 'foes' | 'kills' | 'relic' | 'wayside'> {
  won: boolean;
  /** The yards cleared, the hall among them: a win counts as all of them, whatever this says. */
  yards: number;
  /** His lowest health, in percent, and whether he went down and got up again. */
  lowest: number;
  revived: boolean;
  /** The run's length in tenths of a simulated second. */
  tenths: number;
}

export interface StageSettled {
  save: SaveData;
  reward: Reward;
  /** The waves of a chapter run it counted as, for the tasks and the lanterns. */
  waves: number;
  /** It opened something the results have to name: more than the next stage. */
  opens: boolean;
}

/** The stage is the first the player has not cleared, on the normal track: the only one with grit. */
function isFrontier(save: SaveData, at: StageAt): boolean {
  return !at.hard && firstUncleared(save) === stageNumber(at.chapter, at.stage);
}

/** What he brings into a stage of the path: the lobby's `loadout`, with the grit for his first uncleared stage only. */
export function stageLoadout(save: SaveData, at: StageAt): Loadout {
  return loadout(isFrontier(save, at) ? save : { ...save, grit: 0 }, at.chapter, !!at.hard, BALANCE.stages.grit);
}

/** The grit after the stage: gone once the stage it was gathered at is cleared, one more for a loss there that got far enough. */
function gritAfter(save: SaveData, run: StageRun, counts: boolean): number {
  if (!isFrontier(save, run)) return save.grit;
  if (run.won) return 0;
  return counts ? Math.min(save.grit + 1, Math.max(save.grit, BALANCE.grit.max)) : save.grit;
}

/** Pays and counts a finished stage. `save` is the player's from before it, `rand` gives [0, 1) for the drops. */
export function settleStage(save: SaveData, run: StageRun, rand: () => number = Math.random): StageSettled {
  const { chapter, stage, won } = run;
  const hard = !!run.hard;
  const n = stageNumber(chapter, stage);
  const pay = stagePay(save, {
    chapter,
    stage,
    hard,
    won,
    lowest: run.lowest,
    revived: run.revived,
    yards: won ? YARDS : run.yards,
    fresh: !stageCleared(save, n, hard),
    wayside: run.wayside,
  }, rand);
  const cleared = won ? clearStage(save, { chapter, stage, hard, stars: pay.stars, tenths: run.tenths }).save : save;
  const grit = gritAfter(save, run, pay.grit);
  const { save: next, ...counted } = creditRun(save, { ...cleared, grit }, run, pay);
  const firstClear = !isCleared(save, chapter, hard) && isCleared(next, chapter, hard);
  const hardUnlocked = !hard && !hardStagesOpen(save, chapter) && hardStagesOpen(next, chapter);
  const chest = stageChestWaiting(next, n, hard) && !stageChestWaiting(save, n, hard);
  return {
    save: next,
    waves: pay.waves,
    opens: firstClear || hardUnlocked || counted.unlocks.length > 0,
    reward: {
      ...counted,
      copper: pay.copper,
      offering: 0,
      altar: 0,
      wayside: pay.wayside,
      // the Stele's pay comes with the doors'
      curses: 0,
      chests: chest ? [{ ...chestPay(climb(chapter, hard), stage - 1), index: stage - 1 }] : [],
      xp: pay.xp,
      firstClear,
      stars: pay.stars,
      bestStars: stageTrack(save, hard).stars[n - 1] ?? 0,
      hardUnlocked,
      hard,
      intro: false,
      newBest: false,
      best: 0,
      nextChest: null,
      drops: pay.drops,
      grit: grit > save.grit ? grit : 0,
    },
  };
}
