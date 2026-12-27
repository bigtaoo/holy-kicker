import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { bestTier } from './gear';
import { hardOpenAt, isCleared, playableChapters, settleRun } from './progress';
import { chestsWaitingCount, openProgressChest } from './progressChests';
import { newSave, readSave, type SaveData } from './save';
import { clearStage, openStageChest, stageChestsIn, type StageClear } from './stageClear';
import { firstUncleared, stageChestWaiting, stageCleared, stageOpen } from './stages';
import { earnedSutras, sutraGoal, unlockedRelics } from './unlocks';

const PER = BALANCE.stages.perChapter;
const reload = (s: SaveData) => readSave(JSON.parse(JSON.stringify(s)));
const run = (chapter: number, stage: number, over: Partial<StageClear> = {}): StageClear => ({ chapter, stage, hard: false, stars: 2,
  tenths: 1500, ...over });
const win = (s: SaveData, ...runs: StageClear[]) => runs.reduce((save, r) => clearStage(save, r).save, s);
/** A chapter's five stages won with these stars. */
const chapter = (c: number, stars: number[], hard = false) => stars.map((n, k) => run(c, k + 1, { stars: n, hard }));

/** The sutras a clear or a wave earns; the others count runs and evolutions, which a won stage does not note. */
const byProgress = (s: SaveData) => earnedSutras(s).filter((id) => ['clear', 'wave'].includes(sutraGoal(id).kind));

describe('a won stage', () => {
  it('moves the path on, and reads the same after a reload', () => {
    const s = win(newSave(), run(1, 1));
    expect(s.stages.stars.slice(0, 3)).toEqual([2, 0, 0]);
    expect(s.stages.times[0]).toBe(1500);
    expect(firstUncleared(s)).toBe(2);
    expect(stageOpen(s, 2, false)).toBe(true);
    expect(stageOpen(s, 3, false)).toBe(false);
    expect(s.firstRunDone).toBe(true);
    expect(reload(s)).toEqual(s);
  });

  it('keeps the most stars and the fastest time, each on its own', () => {
    const s = win(newSave(), run(1, 1, { stars: 3, tenths: 1800 }), run(1, 1, { stars: 1, tenths: 1200 }), run(1, 1, { tenths: 1600 }));
    expect([s.stages.stars[0], s.stages.times[0]]).toEqual([3, 1200]);
  });

  it('shows in the chapter fields as the waves it stands for, and never as a clear', () => {
    const s = win(newSave(), ...chapter(1, [3, 3, 3, 3]));
    expect(s.best[0]).toBe(BALANCE.chests[3].wave);
    expect([s.cleared, s.stars[0] ?? 0, playableChapters(s)]).toEqual([0, 0, 1]);
    expect(reload(s)).toEqual(s);
  });

  it('clears the chapter with its fifth stage, with the stars of its weakest one', () => {
    const before = win(newSave(), ...chapter(1, [3, 2, 3, 3]));
    const { save: s, unlocks, opens } = clearStage(before, run(1, 5, { stars: 3 }));
    expect([s.cleared, s.best[0], s.stars[0], s.chapter]).toEqual([1, BALANCE.waves, 2, 2]);
    expect(isCleared(s, 1, false)).toBe(true);
    expect(unlocks.length).toBeGreaterThan(0);
    expect(opens).toBe(true);
    // the other stages keep their own stars, now and after a reload
    expect(s.stages.stars.slice(0, PER)).toEqual([3, 2, 3, 3, 3]);
    expect(reload(s)).toEqual(s);
  });

  it('unlocks what the same clears unlock on the open field', () => {
    let yard = newSave(), open = newSave();
    for (let c = 1; c <= BALANCE.chapters; c++) {
      yard = win(yard, ...chapter(c, [3, 3, 3, 3, 3]));
      open = settleRun(open, { chapter: c, waves: BALANCE.waves, revived: false, lowest: 100 }, () => 0.5).save;
      expect(yard.cleared).toBe(c);
      expect(unlockedRelics(yard)).toEqual(unlockedRelics(open));
      for (const r of unlockedRelics(open)) expect(bestTier(yard.gear, r)).toBeGreaterThanOrEqual(0);
      expect(byProgress(yard)).toEqual(byProgress(open));
    }
    expect(yard.stages.stars).toEqual(open.stages.stars);
    expect(yard.chapter).toBe(open.chapter);
  });

  it('opens hard mode at twelve stars, in the chapter still being played too', () => {
    const three = win(newSave(), ...chapter(1, [3, 3, 3]));
    expect(hardOpenAt(three, 1)).toBe(false);
    const { save: s, opens } = clearStage(three, run(1, 4, { stars: 3 }));
    expect(opens).toBe(true);
    expect(hardOpenAt(s, 1)).toBe(true);
    // won once more it opens nothing new
    expect(clearStage(s, run(1, 4, { stars: 3 })).opens).toBe(false);
    const h = win({ ...s, hard: true }, run(1, 1, { hard: true, stars: 1, tenths: 1700 }));
    expect([h.hardStages.stars[0], h.hardStages.times[0], h.hardBest[0], h.hard]).toEqual([1, 1700, 10, true]);
    expect(h.stages).toEqual(s.stages);
    expect(reload(h)).toEqual(h);
  });

  it('clears a hard chapter without moving the lobby on', () => {
    const s = win(win(newSave(), ...chapter(1, [3, 3, 3, 3, 3]), ...chapter(2, [1])), ...chapter(1, [2, 2, 1, 2, 2], true));
    expect(isCleared(s, 1, true)).toBe(true);
    expect([s.hardStars[0], s.cleared, s.chapter]).toEqual([1, 1, 2]);
    expect(reload(s)).toEqual(s);
  });

  it('adds nothing to an open-field save but itself', () => {
    const s = readSave({ ...newSave(), cleared: 2, best: [50, 50, 23], stars: [3, 1], chests: [31, 31, 3], opened: [31, 7, 1], chapter: 3,
      times: [9000, 9500], copper: 400, runs: 9, hardBest: [23], hardChests: [3] });
    const w = win(s, run(3, 3));
    expect(w).toEqual({ ...s, firstRunDone: true, best: [50, 50, 30, ...s.best.slice(3)], chests: [31, 31, 7, ...s.chests.slice(3)],
      sutras: w.sutras,
      stages: { ...s.stages, stars: s.stages.stars.map((v, i) => (i === 12 ? 2 : v)),
        times: s.stages.times.map((v, i) => (i === 12 ? 1500 : v)) } });
    expect(reload(w)).toEqual(w);
  });
});

describe('a stage chest', () => {
  it('is paid once, between the path and the open field', () => {
    const s = win(newSave(), run(1, 1), run(1, 2));
    expect(stageChestsIn(s, false)).toBe(2);
    expect(chestsWaitingCount(s)).toBe(2);
    const first = openStageChest(s, 1, false)!;
    expect(first.save.copper).toBeGreaterThan(s.copper);
    expect(openStageChest(first.save, 1, false)).toBeNull();
    expect(openProgressChest(first.save, 1, false, 0)).toBeNull();
    // taken as the open field's chest it is gone from the path as well
    const second = openProgressChest(first.save, 1, false, 1)!;
    expect(stageChestWaiting(second.save, 2, false)).toBe(false);
    expect(openStageChest(second.save, 2, false)).toBeNull();
    for (const end of [second.save, reload(second.save)]) {
      expect(stageChestsIn(end, false)).toBe(0);
      expect(chestsWaitingCount(end)).toBe(0);
    }
  });

  it('is not there for a stage not cleared, and hard mode has its own', () => {
    const s = win(newSave(), ...chapter(1, [3, 3, 3, 3, 3]), run(1, 1, { hard: true }));
    expect(openStageChest(s, 6, false)).toBeNull();
    expect(openStageChest(s, 2, true)).toBeNull();
    expect([stageChestsIn(s, false), stageChestsIn(s, true), stageChestsIn(s, false, 2), stageChestsIn(s, false, 1, 0)]).toEqual([5, 1, 0,
      0]);
    const h = openStageChest(s, 1, true)!.save;
    expect([h.hardOpened[0], h.hardStages.claimed[0], h.opened[0]]).toEqual([1, 1, 0]);
  });

  it('claimed with a stage alone is opened in the chapter too', () => {
    // a save whose stage was claimed before its chapter field was: the next win carries it over
    const s = win(newSave(), run(1, 1));
    const claimed = { ...s, stages: { ...s.stages, claimed: s.stages.claimed.map((b, c) => (c ? b : 1)) } };
    expect(win(claimed, run(1, 2)).opened[0]).toBe(1);
  });
});

describe('the stages during a session', () => {
  it('follow a run on the open field without a reload', () => {
    const s = readSave({ ...newSave(), cleared: 1, best: [50], stars: [1], chests: [31], opened: [0] });
    const opened = openProgressChest(s, 1, false, 4)!.save;
    expect(opened.stages.claimed[0]).toBe(16);
    expect(stageCleared(opened, 5, false)).toBe(true);
    expect(reload(opened).stages).toEqual(opened.stages);
  });
});
