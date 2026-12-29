import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { chapterMul, chestPay } from './progress';
import { newSave } from './save';
import { stagePay, type StageResult } from './stagePay';

const SAVE = { ...newSave(), firstRunDone: true };
const run = (part: Partial<StageResult> = {}): StageResult => ({
  chapter: 1,
  stage: 1,
  hard: false,
  won: true,
  yards: 5,
  lowest: 80,
  revived: false,
  fresh: true,
  ...part,
});
const never = () => 0.999;

describe('what a stage pays', () => {
  it('pays copper by the cleared yard, times the chapter, and more with training', () => {
    expect(stagePay(SAVE, run(), never).copper).toBe(200);
    expect(stagePay(SAVE, run({ chapter: 5 }), never).copper).toBe(200 * chapterMul(5));
    expect(stagePay(SAVE, run({ won: false, yards: 2 }), never).copper).toBe(80);
    expect(stagePay(SAVE, run({ won: false, yards: 0 }), never)).toMatchObject({ copper: 0, xp: 0, stars: 0, drops: [], grit: false });
  });

  it('opens a chest on the first clear alone, a richer one from stage to stage', () => {
    BALANCE.chests.forEach((c, i) => {
      expect(stagePay(SAVE, run({ stage: i + 1 }), never).chest).toEqual({ copper: c.copper, jade: c.jade });
    });
    expect(BALANCE.chests).toHaveLength(BALANCE.stages.perChapter);
    expect(stagePay(SAVE, run({ fresh: false }), never).chest).toBeNull();
    expect(stagePay(SAVE, run({ won: false, yards: 4 }), never).chest).toBeNull();
    // a hard stage's lies as far up the climb as a hard chapter's
    expect(stagePay(SAVE, run({ hard: true }), never).chest?.copper).toBe(chestPay(1 + BALANCE.hardStage, 0).copper);
  });

  it('drops as much a minute as a chapter run, and always something from a fifth stage and a first run', () => {
    expect(stagePay(SAVE, run(), never).drops).toHaveLength(2);
    expect(stagePay(SAVE, run({ won: false, yards: 1 }), never).drops).toHaveLength(0);
    expect(stagePay(SAVE, run({ won: false, yards: 1 }), () => 0).drops).toHaveLength(1);
    expect(stagePay(newSave(), run({ won: false, yards: 1 }), never).drops).toHaveLength(1);
    expect(stagePay(SAVE, run({ stage: 5 }), never).drops.length).toBeGreaterThan(0);
  });

  it('gives the stars of the run, and grit for a loss that cleared a yard', () => {
    expect(stagePay(SAVE, run(), never).stars).toBe(3);
    expect(stagePay(SAVE, run({ lowest: 20 }), never).stars).toBe(2);
    expect(stagePay(SAVE, run({ revived: true }), never).stars).toBe(1);
    expect([run(), run({ won: false, yards: 1 }), run({ won: false, yards: 0 })].map((r) => stagePay(SAVE, r, never).grit))
      .toEqual([false, true, false]);
  });
});
