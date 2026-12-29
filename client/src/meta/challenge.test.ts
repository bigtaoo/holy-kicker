import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, stageConfig } from '@hk/engine';
import { DAILY_STAGE, STAGES, type Challenge } from '@hk/protocol';
import { BALANCE } from './balance';
import { challengeBonus, challengeChapter, challengeSetup, challengeState, hoursLeft, milestonePay, settleChallenge, streakJade,
  streakOn } from './challenge';
import { EVOLVE_IDS } from './codex';
import { gearStats } from './gear';
import { chapterMul } from './progress';
import { newSave, type SaveData } from './save';
import { trainingStats } from './training';

const DAY = 86_400_000;
const daily: Challenge = {
  id: 'd20261018',
  kind: 'daily',
  start: 20_379 * DAY,
  end: 20_380 * DAY,
  seed: 123456,
  chapter: 'furthest',
  waves: 50,
  mutator: null,
  loadout: null,
  engine: ENGINE_VERSION,
};
const player = (more: Partial<SaveData> = {}): SaveData => ({ ...newSave(), level: 3, firstRunDone: true, cleared: 2, ...more });

describe('daily challenge', () => {
  it('opens at the unlock level once the first run is done, and asks a client on another engine to update', () => {
    expect(challengeState({ ...player(), level: BALANCE.challenge.unlockLevel - 1 }, daily)).toBe('locked');
    expect(challengeState({ ...player(), firstRunDone: false }, daily)).toBe('locked');
    expect(challengeState(player(), daily)).toBe('open');
    expect(challengeState(player(), daily, ENGINE_VERSION + 1)).toBe('update');
    expect(challengeState(player({ challenge: daily.id }), daily)).toBe('done');
    // yesterday's run does not close today's
    expect(challengeState(player({ challenge: 'd20261017' }), daily)).toBe('open');
  });

  it("plays the furthest unlocked chapter on the normal track, or the record's own", () => {
    expect(challengeChapter(player(), daily)).toBe(3);
    expect(challengeChapter(player({ hard: true }), daily)).toBe(3);
    expect(challengeChapter(player({ cleared: BALANCE.chapters }), daily)).toBe(BALANCE.chapters);
    expect(challengeChapter(player(), { ...daily, chapter: 2 })).toBe(2);
  });

  it("sets the run up from the record with the player's loadout, no revives and no hard mode", () => {
    const save = player({ hard: true, relic: 'fish', monk: 'fat' });
    expect(challengeSetup(save, daily)).toMatchObject({
      chapter: 3,
      waves: 50,
      revives: 0,
      relic: 'fish',
      monk: 'fat',
      hard: false,
      firstRun: false,
      seed: daily.seed,
      bonus: challengeBonus(save),
    });
    // the record's mutator; one this build does not know plays as none
    expect(challengeSetup(save, { ...daily, mutator: 'glass' }).mutator).toBe('glass');
    expect(challengeSetup(save, { ...daily, mutator: 'newer' }).mutator).toBeNull();
    // the worn gear and the training line, nothing for grit or the novice
    const fresh = newSave();
    expect(challengeBonus(fresh)).toEqual({ ...trainingStats(fresh), ...gearStats(fresh) });
  });

  it("pays the milestones reached on the day's first run, with copper growing by chapter", () => {
    const { save, reward } = settleChallenge(player(), daily, 3, { waves: 12, kills: 400, evolved: [EVOLVE_IDS[0]] });
    const [m5, m10] = BALANCE.challenge.milestones;
    expect(reward.counted).toBe(true);
    expect(reward.reached.map((m) => m.wave)).toEqual([5, 10]);
    expect(reward.copper).toBe(Math.round(m5.copper * chapterMul(3)) + Math.round(m10.copper * chapterMul(3)));
    expect(reward.jade).toBe(m5.jade + m10.jade + streakJade(1));
    expect(reward.streak).toBe(1);
    expect(save.copper).toBe(player().copper + reward.copper);
    expect(save.jade).toBe(player().jade + reward.jade);
    expect(save.challenge).toBe(daily.id);
    expect(save.runs).toBe(player().runs + 1);
    expect(save.kills).toBe(player().kills + 400);
    expect(save.codex).toEqual([EVOLVE_IDS[0]]);
    // waves, chests and experience stay with the chapters
    expect(save.best).toEqual(player().best);
    expect(save.xp).toBe(player().xp);
  });

  it('pays only the streak for a run with no milestone, and nothing for a practice run', () => {
    const one = streakJade(1);
    expect(settleChallenge(player(), daily, 1, { waves: 4, kills: 10 }).reward).toEqual({ counted: true, reached: [], copper: 0, jade: one,
      streak: 1, streakJade: one });
    const practice = settleChallenge(player({ challenge: daily.id, streak: 4, streakDay: 20_379 }), daily, 3, { waves: 50, kills: 900 });
    expect(practice.reward).toEqual({ counted: false, reached: [], copper: 0, jade: 0, streak: 0, streakJade: 0 });
    expect(practice.save.streak).toBe(4);
    // the day's best counts every run, practice too
    expect(practice.save.dailyBest).toEqual({ id: daily.id, waves: 50 });
    expect(settleChallenge(practice.save, daily, 3, { waves: 7, kills: 0 }).save.dailyBest.waves).toBe(50);
    expect(practice.save.copper).toBe(player().copper);
    expect(practice.save.runs).toBe(player().runs + 1);
  });

  it('pays every milestone for a full clear', () => {
    const { reward } = settleChallenge(player(), daily, 1, { waves: 50, kills: 0 });
    expect(reward.reached).toEqual(BALANCE.challenge.milestones.map((m) => milestonePay(m, 1)));
  });

  it('grows the streak on days in a row up to its cap, and starts it over after a missed day', () => {
    const { cap, jade } = BALANCE.challenge.streak;
    const day = (n: number): Challenge => ({ ...daily, id: `d${20261018 + n}`, start: (20_379 + n) * DAY, end: (20_380 + n) * DAY });
    let s = player();
    const paid: number[] = [];
    for (let n = 0; n < cap + 2; n++) {
      const r = settleChallenge(s, day(n), 1, { waves: 0, kills: 0 });
      paid.push(r.reward.streakJade);
      s = r.save;
    }
    expect(paid).toEqual([...Array(cap + 2)].map((_, i) => Math.min(i + 1, cap) * jade));
    expect(s.streak).toBe(cap + 2);
    expect(streakOn(s, 20_379 + cap + 2)).toBe(cap + 2);
    // a missed day: the lobby shows it broken, the next run starts at one and the best stays
    expect(streakOn(s, 20_379 + cap + 3)).toBe(0);
    const after = settleChallenge(s, day(cap + 3), 1, { waves: 0, kills: 0 });
    expect(after.reward.streak).toBe(1);
    expect(after.save.bestStreak).toBe(cap + 2);
  });

  it('counts whole hours left, at least one while the day is open', () => {
    expect(hoursLeft(daily.end, daily.start)).toBe(24);
    expect(hoursLeft(daily.end, daily.end - 90 * 60_000)).toBe(2);
    expect(hoursLeft(daily.end, daily.end - 1000)).toBe(1);
    expect(hoursLeft(daily.end, daily.end)).toBe(0);
  });
});

// docs/yard-design.md section 9: the challenge played as a yard stage
describe('a daily on a stage', () => {
  const staged: Challenge = { ...daily, stage: DAILY_STAGE, waves: STAGES.waves };

  it("is set up with the engine's own stage, and with nothing of one on an open field", () => {
    const save = player();
    const setup = challengeSetup(save, staged);
    expect({ yard: setup.yard, stage: setup.stage, waves: setup.waves, chapter: setup.chapter }).toEqual(
      stageConfig(challengeChapter(save, staged), DAILY_STAGE),
    );
    expect(setup.revives).toBe(0);
    expect(setup).not.toHaveProperty('variety');
    const open = challengeSetup(save, daily);
    expect(open).not.toHaveProperty('yard');
    expect(open).not.toHaveProperty('stage');
  });

  it('has its milestones at the ends of three yards and of the hall, for the same pay in all', () => {
    const { milestones, stageMilestones } = BALANCE.challenge;
    const { yardWaves, waves } = STAGES;
    expect(stageMilestones.map((m) => m.wave)).toEqual([yardWaves, 2 * yardWaves, 3 * yardWaves, waves]);
    const pay = (l: readonly { copper: number; jade: number }[]) => l.map(({ copper, jade }) => ({ copper, jade }));
    expect(pay(stageMilestones)).toEqual(pay(milestones));
    const all = settleChallenge(player(), staged, 1, { waves, kills: 0 }).reward;
    expect(all.reached).toEqual(stageMilestones.map((m) => milestonePay(m, 1)));
    // a yard short of its last wave pays nothing for it
    expect(settleChallenge(player(), staged, 1, { waves: 2 * yardWaves - 1, kills: 0 }).reward.reached.map((m) => m.wave)).toEqual([
      yardWaves,
    ]);
  });
});
