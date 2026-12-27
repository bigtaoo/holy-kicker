import type { RunConfig } from './config';

// Every stage's own numbers (docs/yard-design.md section 8): a row per chapter, an entry per stage. They
// are set by bots (docs/yard.md "Every stage its row"), who play each stage with the stats the stage
// journey (`npm run journey -- stages`) brings to it. What all stages share is stage.ts.

export const STAGE_ROWS = {
  /** What a hurt takes in the stage, in percent of the open field's: what sets its difficulty. */
  hurt: [
    [180, 360, 375, 500, 525],
    [300, 655, 420, 640, 530],
    [360, 580, 410, 470, 510],
    [355, 985, 395, 820, 620],
    [360, 685, 350, 645, 420],
    [365, 465, 330, 585, 330],
    [275, 550, 250, 415, 265],
    [260, 595, 265, 625, 340],
    [275, 700, 250, 575, 305],
    [275, 555, 275, 560, 335],
    [335, 610, 305, 515, 275],
    [270, 535, 255, 315, 265],
    [240, 570, 215, 605, 255],
    [235, 730, 300, 625, 295],
    [365, 850, 340, 390, 300],
    [420, 900, 385, 520, 350],
    [370, 565, 355, 480, 315],
    [460, 1070, 360, 435, 360],
    [405, 1110, 400, 735, 425],
    [535, 1155, 440, 840, 415],
  ],
  /** The stage's share of its chapter's LADDER.hp extra (over 100 %), in percent: how long its mobs stand. */
  hpShare: [
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [11, 14, 16, 19, 22],
    [14, 16, 18, 20, 22],
    [14, 16, 18, 20, 22],
    [13, 16, 18, 20, 22],
    [11, 13, 15, 19, 21],
    [7, 8, 9, 10, 11],
    [9, 11, 12, 14, 16],
    [8, 10, 11, 13, 14],
    [7, 8, 9, 11, 12],
    [6, 7, 8, 9, 10],
  ],
  /** The health of the hall's foe, in percent of its wave's (STAGE.hall.wave): how long the hall lasts. */
  hallHp: [
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1120, 620, 600],
    [2080, 620, 1300, 620, 540],
    [2080, 620, 1300, 620, 640],
    [2080, 620, 1300, 620, 640],
    [2080, 620, 1300, 620, 640],
    [2080, 620, 1300, 620, 640],
    [2080, 620, 1120, 620, 400],
    [2080, 620, 1120, 620, 460],
    [2080, 620, 1120, 620, 460],
    [2080, 620, 1120, 620, 460],
    [3700, 620, 2000, 620, 440],
    [3700, 620, 2000, 620, 440],
    [3700, 620, 2000, 620, 440],
    [3700, 620, 2000, 620, 440],
    [3700, 620, 2000, 620, 330],
  ],
};

/** What hard mode makes of a stage's hurt, in percent, a number per chapter: a skilled player with the gear of a chapter
 * later wins it about every other time. Ramped in over the waves like the chapter's own (CHAPTER_RAMP). */
export const HARD_HURT: readonly number[] = [335, 155, 170, 200, 110, 165, 120, 100, 130, 115, 135, 115, 120, 145, 125, 175, 120, 100, 120,
  115];

/** The entry of the run's chapter in a table with one a chapter; past the last chapter, the last one's. */
export function ofChapter<T>(c: RunConfig, rows: readonly T[]): T {
  return rows[Math.min(Math.max(c.chapter, 1), rows.length) - 1];
}

/** The entry of the run's stage in a table of STAGE_ROWS. */
export function ofRow(c: RunConfig, rows: readonly (readonly number[])[]): number {
  const row = ofChapter(c, rows);
  return row[Math.min(Math.max(c.stage ?? 1, 1), row.length) - 1];
}
