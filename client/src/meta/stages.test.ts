import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { newSave, readSave, SAVE_VERSION, type SaveData } from './save';
import { mergeSaves } from './saveMerge';
import { chapterCleared, firstUncleared, hardStagesOpen, newStages, stageBlessings, stageChestWaiting, stageCleared, stageNumber, stageOpen,
  stageStars } from './stages';

const PER = BALANCE.stages.perChapter;
const STAGES = BALANCE.chapters * PER;
const FULL = 2 ** PER - 1;
const fill = (v: number) => new Array<number>(BALANCE.chapters).fill(v);

/** A version 10 save with these chapter fields over a new one's. */
function old(over: Partial<SaveData>): SaveData {
  return readSave({ ...newSave(), version: 10, stages: undefined, hardStages: undefined, ...over });
}

/** A new save with these stars on the first normal stages, and on hard mode's. */
function yards(stars: number[], hard: number[] = []): SaveData {
  const track = (list: number[]) => ({ ...newStages(), stars: newStages().stars.map((_, i) => list[i] ?? 0) });
  return readSave({ ...newSave(), stages: track(stars), hardStages: track(hard) });
}

describe('the yard stages of an older save', () => {
  it('are none for an empty one', () => {
    for (const s of [newSave(), readSave({}), old({})]) {
      expect(s.stages).toEqual(newStages());
      expect(s.hardStages).toEqual(newStages());
      expect(firstUncleared(s)).toBe(1);
      expect(stageBlessings(s)).toBe(0);
    }
  });

  it('are all hundred, normal and hard, for a finished one', () => {
    const s = old({ cleared: BALANCE.chapters, best: fill(50), stars: fill(3), chests: fill(FULL), opened: fill(FULL), hardBest: fill(50),
      hardStars: fill(2), hardChests: fill(FULL), hardOpened: fill(FULL), times: fill(4000), hardTimes: fill(5000) });
    expect(s.stages).toEqual({ stars: new Array(STAGES).fill(3), times: new Array(STAGES).fill(0), claimed: fill(FULL) });
    expect(s.hardStages).toEqual({ stars: new Array(STAGES).fill(2), times: new Array(STAGES).fill(0), claimed: fill(FULL) });
    expect(firstUncleared(s)).toBeNull();
    expect(stageStars(s)).toBe(STAGES * 3);
    expect(stageBlessings(s)).toBe(BALANCE.blessings.length);
  });

  it.each([[9, 0], [10, 1], [19, 1], [20, 2], [30, 3], [40, 4], [49, 4]])('best wave %i of the first uncleared chapter clears %i',
    (wave, n) => {
      const s = old({ cleared: 1, best: [50, wave], stars: [2], grit: 3 });
      expect(s.stages.stars.slice(0, 2 * PER)).toEqual([2, 2, 2, 2, 2, ...Array.from({ length: PER }, (_, k) => (k < n ? 1 : 0))]);
      // the grit stays, and is now for the stage the player stands at
      expect(s.grit).toBe(3);
      expect(firstUncleared(s)).toBe(PER + n + 1);
      expect(stageOpen(s, PER + n + 1, false)).toBe(true);
      expect(chapterCleared(s, 2, false)).toBe(false);
    });

  it('count no best wave past the first uncleared chapter', () => {
    expect(old({ cleared: 0, best: [10, 50, 50] }).stages.stars.filter(Boolean)).toEqual([1]);
  });

  it('keep hard mode where it was open, with its best wave and its chests', () => {
    const s = old({ cleared: 3, best: [50, 50, 50], stars: [3, 3, 2], hardBest: [50, 25], hardStars: [2], hardChests: [31, 3],
      hardOpened: [30, 1] });
    expect(s.hardStages.stars.slice(0, 2 * PER)).toEqual([2, 2, 2, 2, 2, 1, 1, 0, 0, 0]);
    expect(s.hardStages.claimed.slice(0, 2)).toEqual([30, 1]);
    expect([1, 2, 3, 4].map((c) => hardStagesOpen(s, c))).toEqual([true, true, false, false]);
    expect(chapterCleared(s, 1, true)).toBe(true);
    // chapter 1's first chest and chapter 2's second still wait; its third stage is not cleared
    expect([1, 2, 6, 7, 8].map((n) => stageChestWaiting(s, n, true))).toEqual([true, false, false, true, false]);
  });

  it("keep the short first run's chest until stage 1 is cleared", () => {
    // that run gives chapter 1's first chest at wave 5, while stage 1 counts as cleared from wave 10
    const s = old({ best: [7], chests: [1], opened: [0] });
    expect([firstUncleared(s), stageChestWaiting(s, 1, false)]).toEqual([1, false]);
    const on = yards([1]);
    expect([firstUncleared(on), stageChestWaiting(on, 1, false)]).toEqual([2, true]);
    expect(stageChestWaiting(readSave({ ...s, best: [10] }), 1, false)).toBe(true);
  });

  it('come out the same upgraded twice, and grow with the open field afterwards', () => {
    const s = old({ cleared: 1, best: [50, 31], stars: [3], chests: [31, 7], opened: [31, 1] });
    expect(s.version).toBe(SAVE_VERSION);
    expect(readSave({ ...s })).toEqual(s);
    // the same save played on in the open field, which writes its chapter fields alone
    const on = readSave({ ...s, cleared: 2, best: [50, 50], stars: [3, 2], chests: [31, 31], opened: [31, 7] });
    expect(on.stages.stars.slice(PER, 2 * PER)).toEqual([2, 2, 2, 2, 2]);
    expect(on.stages.claimed.slice(0, 2)).toEqual([31, 7]);
  });
});

describe('the stage track as stored', () => {
  it('checks every value on its own', () => {
    const raw = { stars: [3, 9, -1, 'x', 1.7], times: [1500, null, 900, 5, -3], claimed: [255, -4, 'x', 2.5], extra: 1 };
    const { stages } = readSave({ ...newSave(), stages: raw });
    expect(stages.stars.slice(0, 6)).toEqual([3, 3, 0, 0, 1, 0]);
    // no time on an uncleared stage
    expect(stages.times.slice(0, 6)).toEqual([1500, 0, 0, 0, 0, 0]);
    expect(stages.claimed.slice(0, 5)).toEqual([FULL, 0, 0, 2, 0]);
    expect(stages.stars).toHaveLength(STAGES);
    for (const bad of [null, 7, 'x', [], { stars: 'x' }]) expect(readSave({ ...newSave(), stages: bad }).stages).toEqual(newStages());
  });

  it("has a stage for each of a chapter's chests", () => {
    expect(BALANCE.chests).toHaveLength(PER);
  });
});

describe('which stages are open', () => {
  it('opens a normal stage once the one before it is cleared, across chapters', () => {
    const s = yards([1, 1, 1, 1, 1, 2]);
    expect([0, 1, 6, 7, 8, STAGES + 1].map((n) => stageOpen(s, n, false))).toEqual([false, true, true, true, false, false]);
    expect(firstUncleared(s)).toBe(7);
    expect(chapterCleared(s, 1, false)).toBe(true);
  });

  it("opens a chapter's hard mode at 12 of its 15 stars, then stage by stage", () => {
    expect(hardStagesOpen(yards([3, 3, 3, 1, 1]), 1)).toBe(false);
    const s = yards([3, 3, 3, 2, 1, 3, 3, 3, 3], [1]);
    expect(hardStagesOpen(s, 1)).toBe(true);
    expect([1, 2, 3].map((n) => stageOpen(s, n, true))).toEqual([true, true, false]);
    // chapter 2 has its 12 stars: its first hard stage needs no clear of chapter 1's
    expect([6, 7].map((n) => stageOpen(s, n, true))).toEqual([true, false]);
    // a hard stage cleared stays open whatever the stars say
    expect(stageOpen(yards([1], [1]), 1, true)).toBe(true);
  });

  it('counts a star blessing every 50 stars', () => {
    expect([49, 50, 99, 100].map((n) => stageBlessings(yards([...new Array<number>(Math.floor(n / 3)).fill(3), n % 3])))).toEqual([0, 1, 1,
      2]);
  });
});

describe('merging the stages of two saves', () => {
  it('takes per stage the most stars, the fastest time and every chest claimed, both ways round', () => {
    const at = (stars: number[], times: number[], claimed: number) =>
      readSave({ ...newSave(), stages: { stars, times, claimed: [claimed] }, hardStages: { stars, times, claimed: [claimed] } });
    const a = at([3, 1, 1], [1500, 1400, 0], 1);
    const b = at([1, 2, 0, 1], [1300, 0, 0, 1600], 2);
    for (const m of [mergeSaves(a, b), mergeSaves(b, a)]) {
      for (const t of [m.stages, m.hardStages]) {
        expect(t.stars.slice(0, 5)).toEqual([3, 2, 1, 1, 0]);
        expect(t.times.slice(0, 5)).toEqual([1300, 1400, 0, 1600, 0]);
        expect(t.claimed[0]).toBe(3);
      }
    }
  });

  it("counts a version 10 save's chapters against a version 11 save's stages", () => {
    const ten = old({ cleared: 1, best: [50, 22], stars: [2], chests: [31, 3], opened: [31, 1], runs: 9 });
    const eleven = readSave({ ...newSave(), stages: { stars: [3, 1], times: [1500], claimed: [1, 2] } });
    for (const m of [mergeSaves(ten, eleven), mergeSaves(eleven, ten)]) {
      expect(m.stages.stars.slice(0, 8)).toEqual([3, 2, 2, 2, 2, 1, 1, 0]);
      expect(m.stages.times[0]).toBe(1500);
      expect(m.stages.claimed.slice(0, 2)).toEqual([31, 3]);
      expect(stageCleared(m, stageNumber(2, 2), false)).toBe(true);
    }
  });
});
