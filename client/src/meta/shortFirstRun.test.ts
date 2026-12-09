import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { chestWaves, runWaves, settleRun } from './progress';
import { newSave } from './save';

// The first run ends on the first mid-boss (docs/retention.md "A shorter first run"): a first win
// that pays its waves and chests and opens the lobby, but is no clear; the next run is the chapter.

const SHORT = BALANCE.firstRun.waves;

describe('the short first run', () => {
  it('is the first run of chapter 1 only', () => {
    expect(SHORT).toBeLessThan(BALANCE.waves);
    expect(runWaves(newSave(), 1, false)).toBe(SHORT);
    expect(runWaves(newSave(), 1, true)).toBe(BALANCE.waves);
    expect(runWaves(newSave(), 2, false)).toBe(BALANCE.waves);
    expect(runWaves({ ...newSave(), firstRunDone: true }, 1, false)).toBe(BALANCE.waves);
    // a dev start past its end (?wave=35) plays the full chapter, one up to it the short run
    expect(runWaves(newSave(), 1, false, SHORT)).toBe(SHORT);
    expect(runWaves(newSave(), 1, false, SHORT + 1)).toBe(BALANCE.waves);
  });

  it('is an intro only for the length runWaves gives the first run', () => {
    expect(settleRun({ ...newSave(), firstRunDone: true }, { chapter: 1, waves: SHORT, length: SHORT }, () => 0.5).reward.intro).toBe(
      false,
    );
    expect(settleRun(newSave(), { chapter: 1, waves: 30, length: 30 }, () => 0.5).reward.intro).toBe(false);
  });

  it('won: paid and its chests reached, no clear, stars or grit, and the full chapter next', () => {
    const { save, reward } = settleRun(newSave(), { chapter: 1, waves: SHORT, length: SHORT }, () => 0.5);
    expect(reward).toMatchObject({ intro: true, firstClear: false, stars: 0, grit: 0, newcomer: true, newBest: true });
    expect(reward.copper).toBeGreaterThan(0);
    expect(reward.chests.map((c) => c.wave)).toEqual(chestWaves(true).filter((w) => w <= SHORT));
    expect(save).toMatchObject({ firstRunDone: true, cleared: 0, chapter: 1, grit: 0, runs: 1 });
    expect(save.best[0]).toBe(SHORT);
    expect(save.stars[0]).toBe(0);
    expect(runWaves(save, 1, false)).toBe(BALANCE.waves);
  });

  it('lost before its end: a lost run like any other, grit included', () => {
    const { save, reward } = settleRun(newSave(), { chapter: 1, waves: 12, length: SHORT }, () => 0.5);
    expect(reward).toMatchObject({ intro: false, firstClear: false, stars: 0, grit: 1 });
    expect(save.grit).toBe(1);
  });

  it('leaves the full chapter as it was', () => {
    const won = settleRun({ ...newSave(), firstRunDone: true }, { chapter: 1, waves: BALANCE.waves, length: BALANCE.waves }, () => 0.5);
    expect(won.reward).toMatchObject({ intro: false, firstClear: true });
    const lost = settleRun({ ...newSave(), firstRunDone: true }, { chapter: 1, waves: SHORT }, () => 0.5);
    expect(lost.reward).toMatchObject({ intro: false, firstClear: false, grit: 1 });
  });

  it('pays its first chest early, on the wave of the first elite (docs/retention.md "The first three minutes")', () => {
    const at = BALANCE.firstRun.chestWave;
    expect(chestWaves(true)).toEqual([at, ...BALANCE.chests.slice(1).map((c) => c.wave)]);
    expect(chestWaves(false)).toEqual(BALANCE.chests.map((c) => c.wave));
    expect(at).toBeLessThan(BALANCE.chests[0].wave);
    const early = settleRun(newSave(), { chapter: 1, waves: at, length: SHORT }, () => 0.5).reward;
    expect(early.chests.map((c) => c.wave)).toEqual([at]);
    expect(settleRun(newSave(), { chapter: 1, waves: at - 1, length: SHORT }, () => 0.5).reward.chests).toEqual([]);
    // a full chapter keeps its chests where they were
    const full = settleRun({ ...newSave(), firstRunDone: true }, { chapter: 1, waves: at, length: BALANCE.waves }, () => 0.5).reward;
    expect(full.chests).toEqual([]);
  });
});
