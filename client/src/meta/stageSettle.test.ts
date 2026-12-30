import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { chestPay, doubleCopper, isCleared, stage as climb } from './progress';
import { newSave, readSave, type SaveData } from './save';
import { openStageChest } from './stageClear';
import { stagePay } from './stagePay';
import { settleStage, stageLoadout, type StageRun } from './stageSettle';
import { newStages, stageChestWaiting } from './stages';

const PER = BALANCE.stages.perChapter;
const NONE = () => 0.999;
const reload = (s: SaveData) => readSave(JSON.parse(JSON.stringify(s)));

/** A player with the first `n` stages won with `stars` each, whose old chests are taken. */
function player(n: number, stars = 2, over: Partial<SaveData> = {}): SaveData {
  const track = newStages();
  const cleared = Math.floor(n / PER);
  return {
    ...newSave(),
    firstRunDone: true,
    runs: n,
    cleared,
    chapter: cleared + 1,
    stages: { ...track, stars: track.stars.map((_, i) => (i < n ? stars : 0)),
      claimed: track.claimed.map((_, c) => (c < cleared ? 31 : 0)) },
    ...over,
  };
}

const run = (chapter: number, stage: number, over: Partial<StageRun> = {}): StageRun => ({
  chapter,
  stage,
  won: true,
  yards: PER,
  lowest: 1000,
  revived: false,
  tenths: 1500,
  evolved: [],
  foes: [],
  kills: 0,
  relic: 'staff',
  ...over,
});

describe('a won stage', () => {
  it('pays what stagePay says, once, with its clear in the same save', () => {
    const before = player(1);
    const pay = stagePay(before, { chapter: 1, stage: 2, hard: false, won: true, yards: PER, lowest: 1000, revived: false, fresh: true },
      NONE);
    const { save, reward } = settleStage(before, run(1, 2), NONE);
    expect(reward).toMatchObject({ copper: pay.copper, xp: pay.xp, stars: 3, bestStars: 0, firstClear: false });
    expect(save.copper).toBe(before.copper + pay.copper);
    expect(save.stages.stars[1]).toBe(3);
    expect(reload(save).copper).toBe(save.copper);
    expect(reload(save).stages).toEqual(save.stages);
  });

  it('leaves its chest waiting for the tap on the path, which pays it one time', () => {
    const first = settleStage(player(1), run(1, 2), NONE);
    const chest = chestPay(climb(1, false), 1);
    expect(first.reward.chests).toMatchObject([{ copper: chest.copper, jade: chest.jade }]);
    expect(first.save.jade).toBe(player(1).jade);
    expect(stageChestWaiting(first.save, 2, false)).toBe(true);

    const opened = openStageChest(reload(first.save), 2, false)!;
    expect(opened.save.copper - first.save.copper).toBe(chest.copper);
    expect(opened.save.jade - first.save.jade).toBe(chest.jade);
    expect(openStageChest(reload(opened.save), 2, false)).toBeNull();

    const again = settleStage(opened.save, run(1, 2), NONE);
    expect(again.reward.chests).toEqual([]);
    expect(stageChestWaiting(again.save, 2, false)).toBe(false);
    expect(again.reward.copper).toBe(first.reward.copper);
  });

  it('says a chest that already waits only once', () => {
    const first = settleStage(player(1), run(1, 2), NONE);
    expect(settleStage(first.save, run(1, 2), NONE).reward.chests).toEqual([]);
  });

  it('leaves a chest an old save has claimed claimed, though its stage was never won', () => {
    const old = player(1);
    old.stages.claimed[0] = 0b10;
    const { save, reward } = settleStage(old, run(1, 2), NONE);
    expect(reward.chests).toEqual([]);
    expect(openStageChest(save, 2, false)).toBeNull();
  });

  it('names what the fifth opened: the chapter the first time, hard mode at the twelfth star', () => {
    const fifth = settleStage(player(4), run(1, 5), NONE);
    expect(fifth.reward).toMatchObject({ firstClear: true, hardUnlocked: false });
    expect(fifth.opens).toBe(true);
    expect([isCleared(fifth.save, 1, false), fifth.save.chapter]).toEqual([true, 2]);

    const twelfth = settleStage(
      player(5, 2, { stages: { ...player(5).stages, stars: player(5).stages.stars.map((n, i) => (i === 0 ? 3 : n)) } }),
      run(1, 2),
      NONE,
    );
    expect(twelfth.reward).toMatchObject({ firstClear: false, hardUnlocked: true });
    expect(twelfth.opens).toBe(true);
    expect(settleStage(twelfth.save, run(1, 3), NONE).reward.hardUnlocked).toBe(false);
  });
});

describe('a lost stage', () => {
  it('pays the yards cleared and moves nothing on', () => {
    const before = player(1);
    const two = settleStage(before, run(1, 2, { won: false, yards: 2 }), NONE);
    const four = settleStage(before, run(1, 2, { won: false, yards: 4 }), NONE);
    expect(two.reward.copper).toBeGreaterThan(0);
    expect(four.reward.copper).toBe(two.reward.copper * 2);
    expect(two.reward).toMatchObject({ stars: 0, chests: [], firstClear: false });
    expect(two.save.stages).toEqual(before.stages);
    expect(two.save.copper).toBe(before.copper + two.reward.copper);
    expect(settleStage(before, run(1, 2, { won: false, yards: 0 }), NONE).reward).toMatchObject({ copper: 0, xp: 0, grit: 0 });
  });

  it('adds grit at the first uncleared stage alone, and its win takes the grit away', () => {
    const before = player(2, 2, { grit: 3 });
    const lost = (stage: number, over: Partial<StageRun> = {}) =>
      settleStage(before, run(1, stage, { won: false, yards: 1, ...over }), NONE);
    expect([lost(3).save.grit, lost(3).reward.grit]).toEqual([4, 4]);
    expect([lost(3, { yards: 0 }).save.grit, lost(1).save.grit, lost(3, { hard: true }).save.grit]).toEqual([3, 3, 3]);
    expect(lost(1).reward.grit).toBe(0);
    expect(settleStage(before, run(1, 3), NONE).save.grit).toBe(0);
    expect(settleStage(before, run(1, 1), NONE).save.grit).toBe(3);
    const full = player(2, 2, { grit: BALANCE.grit.max });
    expect(settleStage(full, run(1, 3, { won: false, yards: 1 }), NONE).save.grit).toBe(BALANCE.grit.max);
  });
});

describe('any finished stage', () => {
  it.each([true, false])("pays or charges the doors' copper, and names their share (won: %s)", (won) => {
    const before = player(1);
    const [none, coin, wares] = [undefined, 4, -5].map((wayside) => settleStage(before, run(1, 2, { won, yards: 3, wayside }), NONE));
    expect(none.reward.wayside).toBe(0);
    expect(coin.reward.wayside).toBeGreaterThan(0);
    expect(wares.reward.wayside).toBeLessThan(0);
    for (const { save, reward } of [none, coin, wares]) {
      expect(reward.copper).toBe(none.reward.copper + reward.wayside);
      expect(save.copper).toBe(before.copper + reward.copper);
      // the Stele's pay is in the doors' copper already
      expect(reward.curses).toBe(0);
      expect({ ...save, copper: 0 }).toEqual({ ...none.save, copper: 0 });
    }
  });

  it.each([true, false])('counts what a run on the open field counts (won: %s)', (won) => {
    const before = player(1);
    const { save, reward } = settleStage(before, run(1, 2, { won, yards: 3, kills: 120, foes: ['jar'], evolved: [] }), NONE);
    expect(save.runs).toBe(before.runs + 1);
    expect(save.kills).toBe(before.kills + 120);
    expect(save.foes).toContain('jar');
    expect(save.mastery).not.toEqual(before.mastery);
    expect(reward.xp).toBeGreaterThan(0);
  });

  it('doubles its copper and nothing else', () => {
    const { save, reward } = settleStage(player(1), run(1, 2), NONE);
    const twice = doubleCopper(save, reward);
    expect(twice.copper).toBe(save.copper + reward.copper);
    expect({ ...twice, copper: 0 }).toEqual({ ...save, copper: 0 });
  });
});

it("brings the grit into his first uncleared stage alone, by the stages' own step", () => {
  const save = player(2, 2, { grit: 2 });
  const step = BALANCE.stages.grit.attack ?? 0;
  const attack = (stage: number, hard = false) => stageLoadout(save, { chapter: 1, stage, hard }).bonus.attack ?? 0;
  expect(attack(3) - attack(1)).toBe(2 * step);
  expect(step).toBeGreaterThan(0);
  expect(attack(2)).toBe(attack(1));
});
