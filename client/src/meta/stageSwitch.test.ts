import { describe, expect, it } from 'vitest';
import { openProgressChest } from './progressChests';
import { settleRun } from './progress';
import { newSave, type SaveData } from './save';
import { MemoryStore, SaveStore } from './saveStore';
import { openStageChest } from './stageClear';
import { chapterCleared, firstUncleared, stageChestWaiting, stageNumber, stageOpen } from './stages';
import { settleStage, type StageRun } from './stageSettle';

// The way back from the yard stages and in again (meta/stagesLive.ts): one save played in both forms by turns, read from
// the device in between as a launch does. Nothing won in either is lost in the other, and nothing is paid twice.

const rand = () => 0.5;
const field = (save: SaveData, chapter: number, waves: number, hard = false) =>
  settleRun(save, { chapter, waves, hard, kills: 500, lowest: 90 }, rand).save;
const stage = (save: SaveData, chapter: number, n: number, over: Partial<StageRun> = {}) =>
  settleStage(save, { chapter, stage: n, won: true, yards: 5, lowest: 90, revived: false, tenths: 3000, kills: 500, ...over }, rand).save;
const chapterOf = (save: SaveData, chapter: number, over: Partial<StageRun> = {}) =>
  [1, 2, 3, 4, 5].reduce((s, n) => stage(s, chapter, n, over), save);

/** The save as the next launch reads it. */
function launch(save: SaveData): SaveData {
  const kv = new MemoryStore();
  new SaveStore(kv).save(save);
  return new SaveStore(kv).load();
}

/** What the player has won: none of it may ever go down. */
const won = (s: SaveData): number[] => [
  s.cleared,
  s.level,
  s.runs,
  s.sutras,
  Number(s.firstRunDone),
  ...[s.best, s.stars, s.hardBest, s.hardStars, s.stages.stars, s.hardStages.stars].flat(),
];
const bits = (s: SaveData): number[] => [s.opened, s.hardOpened, s.stages.claimed, s.hardStages.claimed].flat();
function keeps(before: SaveData, after: SaveData): void {
  const [a, b] = [won(before), won(after)];
  expect(b).toHaveLength(a.length);
  b.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(a[i]));
  bits(before).forEach((v, i) => expect(bits(after)[i] & v).toBe(v));
}

describe('stages turned off for a player who was on them', () => {
  it('opens on the open field with the chapter, stars and first run he won in the stages', () => {
    const s = launch(chapterOf(newSave(), 1));
    expect(s).toMatchObject({ firstRunDone: true, cleared: 1, chapter: 2 });
    expect(s.stars[0]).toBe(3);
    expect(s.best[0]).toBe(50);
    // halfway through chapter 2, the open field shows it as far as that
    const half = launch(stage(stage(s, 2, 1), 2, 2));
    expect(half.best[1]).toBe(20);
    expect(half.cleared).toBe(1);
    keeps(s, half);
  });

  it('counts a lost first stage as the first run', () => {
    const s = launch(stage(newSave(), 1, 1, { won: false, yards: 1 }));
    expect(s.firstRunDone).toBe(true);
  });

  it('pays a chest once, in whichever form it is opened', () => {
    const s = chapterOf(newSave(), 1);
    const taken = launch(openStageChest(s, 1, false)!.save);
    expect(openProgressChest(taken, 1, false, 0)).toBeNull();
    const other = openProgressChest(taken, 1, false, 1);
    expect(other).not.toBeNull();
    const back = launch(other!.save);
    expect([1, 2, 3].map((n) => stageChestWaiting(back, n, false))).toEqual([false, false, true]);
    expect(openStageChest(back, 2, false)).toBeNull();
    keeps(taken, back);
  });
});

describe('stages turned on for a player of the open field', () => {
  it('finds the stages his waves are worth, and goes on from there', () => {
    const s = launch(field(field(newSave(), 1, 50), 2, 25));
    expect(chapterCleared(s, 1, false)).toBe(true);
    expect(firstUncleared(s)).toBe(stageNumber(2, 3));
    expect(stageOpen(s, stageNumber(2, 3), false)).toBe(true);
    const on = launch(stage(s, 2, 3));
    expect(on.best[1]).toBe(30);
    keeps(s, on);
  });

  it('leaves a new save new', () => {
    const s = launch(newSave());
    expect(s.firstRunDone).toBe(false);
    expect(firstUncleared(s)).toBe(1);
  });
});

it('keeps the grit both ways', () => {
  const lost = field(field(newSave(), 1, 50), 2, 25);
  expect(lost.grit).toBeGreaterThan(0);
  // it is the first uncleared stage's now, and grows there
  const more = stage(launch(lost), 2, 3, { won: false, yards: 3 });
  expect(more.grit).toBe(lost.grit + 1);
  expect(launch(more).grit).toBe(more.grit);
  expect(field(launch(more), 2, 25).grit).toBeGreaterThanOrEqual(more.grit);
});

it('never takes a thing away, back and forth through chapters and hard mode', () => {
  let s = newSave();
  const turns: ((s: SaveData) => SaveData)[] = [
    (v) => stage(v, 1, 1),
    (v) => field(v, 1, 32),
    (v) => stage(v, 1, 4, { lowest: 20, revived: true }),
    (v) => field(v, 1, 50),
    (v) => chapterOf(v, 1),
    (v) => field(v, 1, 20, true),
    (v) => stage(v, 1, 3, { hard: true }),
    (v) => openStageChest(v, 3, true)!.save,
    (v) => openProgressChest(v, 1, true, 0)!.save,
    (v) => field(v, 2, 12),
    (v) => chapterOf(v, 2),
    (v) => field(v, 3, 5),
    (v) => stage(v, 3, 1),
  ];
  for (const turn of turns) {
    const next = launch(turn(s));
    keeps(s, next);
    // a second read changes nothing more
    expect(launch(next)).toEqual(next);
    s = next;
  }
  expect(s.cleared).toBe(2);
  expect(s.hardBest[0]).toBe(30);
  expect(s.hardStages.claimed[0]).toBe(0b101);
});
