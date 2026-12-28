import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { dyeIndex, ownsDye } from './dyes';
import { newSave, parseSave, type SaveData } from './save';
import { claimTrial, mergeTrial, newTrial, parseTrial, recordTrial, recordTrialStage, thisTrial, TRIAL_STAGES, trialChapter, trialClaimable,
  trialCopper, trialMutator, seasonMutator, trialOpen, trialSetup, trialStage, trialStagesWon, trialWaiting } from './trial';

const T = BALANCE.trial;
const DAY = 24 * 3600 * 1000;
const EPOCH = Date.UTC(2026, 9, 26);
const inSeason = (s: number) => EPOCH + s * BALANCE.merit.days * DAY + DAY / 2;
const NOW = inSeason(1);
const per = <V>(f: (i: number) => V) => Array.from({ length: BALANCE.chapters }, (_, i) => f(i));

/** Every normal chapter cleared, three stars on the first `open`, the first `hard` hard chapters cleared. */
function veteran(open = BALANCE.chapters, hard = 0, extra: Partial<SaveData> = {}): SaveData {
  return {
    ...newSave(),
    firstRunDone: true,
    cleared: BALANCE.chapters,
    best: per(() => BALANCE.waves),
    stars: per((i) => (i < open ? 3 : 1)),
    hardBest: per((i) => (i < hard ? BALANCE.waves : 0)),
    ...extra,
  };
}

describe('the season trial', () => {
  it('opens with the last normal chapter cleared', () => {
    expect(trialOpen(veteran())).toBe(true);
    expect(trialOpen({ ...veteran(), cleared: BALANCE.chapters - 1 })).toBe(false);
    expect(trialClaimable(recordTrial({ ...veteran(), cleared: 5 }, NOW, BALANCE.waves), NOW)).toBe(0);
  });

  it('plays the next hard chapter within the open ones, in hard mode with the season mutator and no revives', () => {
    expect(trialChapter(veteran(1, 0))).toBe(1);
    expect(trialChapter(veteran(12, 4))).toBe(5);
    expect(trialChapter(veteran(3, 4))).toBe(3);
    expect(trialChapter(veteran(BALANCE.chapters, BALANCE.chapters))).toBe(BALANCE.chapters);
    expect(trialChapter({ ...veteran(), stars: per(() => 0) })).toBe(1);
    expect(trialSetup(veteran(12, 4), NOW)).toEqual({ chapter: 5, hard: true, mutator: trialMutator(veteran(), NOW), revives: 0,
      waves: BALANCE.waves });
    expect(T.mutators).toContain(trialMutator(veteran(), NOW));
    expect(trialMutator(veteran(), NOW)).toBe(seasonMutator(1));
    expect(seasonMutator(1)).not.toBe(seasonMutator(2));
  });

  it('keeps the best run of the season, and starts over (keeping the marks) when it turns', () => {
    let s = recordTrial(veteran(), NOW, 30);
    s = recordTrial(s, NOW, 12);
    expect(s.trial).toEqual({ season: 1, best: 30, claimed: 0, cleared: [] });
    s = recordTrial(s, NOW, 999);
    expect(s.trial.best).toBe(BALANCE.waves);
    const later = { ...s, trial: { ...s.trial, cleared: [1] } };
    expect(thisTrial(later, inSeason(2))).toEqual({ season: 2, best: 0, claimed: 0, cleared: [1] });
  });

  it('never goes back a season when the device clock is behind the save', () => {
    const s = recordTrial(veteran(), inSeason(2), 30);
    expect(s.trial).toMatchObject({ season: 2, best: 30 });
    const back = inSeason(1);
    expect(thisTrial(s, back)).toBe(s.trial);
    expect(recordTrial(s, back, 12).trial).toMatchObject({ season: 2, best: 30 });
    expect(recordTrial(s, back, 40).trial).toMatchObject({ season: 2, best: 40 });
    // it plays (and pays) the saved season's trial meanwhile
    expect(trialMutator(s, back)).toBe(seasonMutator(2));
    expect(claimTrial(recordTrial(s, back, BALANCE.waves), back)!.dye).toBe(
      claimTrial(recordTrial(s, inSeason(2), BALANCE.waves), inSeason(2))!.dye,
    );
  });

  it('pays each step reached once a season', () => {
    const s = recordTrial(veteran(BALANCE.chapters, 3), NOW, T.steps[1].wave);
    expect(trialWaiting(s.trial)).toEqual([0, 1]);
    expect(trialClaimable(s, NOW)).toBe(2);
    const got = claimTrial(s, NOW)!;
    expect(got.dye).toBe(-1);
    expect(got.haul.copper).toBe(trialCopper(s, 0));
    expect(trialCopper(s, 0)).toBeGreaterThan(T.steps[0].copper!);
    expect(got.haul.jade).toBe(T.steps[1].jade);
    expect(got.save.copper).toBe(s.copper + got.haul.copper);
    expect(got.save.jade).toBe(s.jade + got.haul.jade);
    expect(claimTrial(got.save, NOW)).toBeNull();
    expect(got.save.trial.cleared).toEqual([]);
  });

  it("gives the season's dye to every monk and its mark for the clear", () => {
    const s = recordTrial(veteran(), NOW, BALANCE.waves);
    const got = claimTrial(s, NOW)!;
    const coral = dyeIndex('coral');
    expect(got.dye).toBe(coral);
    for (const monk of ['kicker', 'fat', 'novice'] as const) expect(ownsDye(got.save, monk, coral), monk).toBe(true);
    expect(got.save.trial.cleared).toEqual([1]);
    expect(got.save.trial.claimed).toBe(2 ** T.steps.length - 1);
  });

  it('pays jade and the mark in a season whose dye the list does not have', () => {
    const at = inSeason(40);
    const got = claimTrial(recordTrial(veteran(), at, BALANCE.waves), at)!;
    expect(got.dye).toBe(-1);
    expect(got.save.trial.cleared).toEqual([40]);
    expect(got.save.dyes).toEqual(newSave().dyes);
  });
});

describe('the stored trial', () => {
  it('reads back as written', () => {
    const s = claimTrial(recordTrial(veteran(), NOW, BALANCE.waves), NOW)!.save;
    expect(parseSave(JSON.stringify(s)).trial).toEqual(s.trial);
  });

  it('reads anything else as never played, and keeps the marks sorted and unique', () => {
    for (const v of [undefined, null, 4, [], 'x']) expect(parseTrial(v)).toEqual(newTrial());
    expect(parseTrial({ season: -3, best: 400, claimed: 99, cleared: [5, 2, 2, -1, 'x', 1.5] }))
      .toEqual({ season: 0, best: BALANCE.waves, claimed: 2 ** T.steps.length - 1, cleared: [2, 5] });
    const many = parseTrial({ cleared: Array.from({ length: 80 }, (_, i) => i) });
    expect(many.cleared.length).toBe(64);
    expect(many.cleared[0]).toBe(16);
  });

  it('merges the same season to the most waves and every claim, another to the later; the marks of both', () => {
    const a = { season: 2, best: 20, claimed: 0b1, cleared: [0] };
    const b = { season: 2, best: 35, claimed: 0b10, cleared: [1] };
    expect(mergeTrial(a, b)).toEqual({ season: 2, best: 35, claimed: 0b11, cleared: [0, 1] });
    const c = { season: 3, best: 5, claimed: 0, cleared: [] };
    expect(mergeTrial(a, c)).toEqual({ ...c, cleared: [0] });
    expect(mergeTrial(c, a)).toEqual({ ...c, cleared: [0] });
  });
});

describe('the season trial as yard stages', () => {
  const won = (n: number, s = veteran()) => {
    for (let i = 1; i <= n; i++) s = recordTrialStage(s, NOW, i);
    return s;
  };

  it('opens each stage by winning the one before, and plays the last again once all are won', () => {
    expect(trialStage(veteran(), NOW)).toBe(1);
    expect(veteran().trial).not.toHaveProperty('stages');
    for (let n = 1; n <= TRIAL_STAGES; n++) {
      expect(trialStagesWon(won(n).trial)).toBe(n);
      expect(trialStage(won(n), NOW)).toBe(Math.min(TRIAL_STAGES, n + 1));
    }
    expect(recordTrialStage(won(TRIAL_STAGES), NOW, TRIAL_STAGES).trial.stages).toBe(TRIAL_STAGES);
  });

  it('counts only the next stage: one already won changes nothing, one ahead skips nothing', () => {
    expect(recordTrialStage(won(3), NOW, 2).trial).toEqual(won(3).trial);
    // stage 4 begun as the season ended and won in the next one
    const later = recordTrialStage(won(3), inSeason(2), 4);
    expect(later.trial).toEqual({ season: 2, best: 0, claimed: 0, cleared: [] });
    expect(trialStage(later, inSeason(2))).toBe(1);
  });

  it('pays the milestones at stages 2, 4 and 5, the same amounts as the waves and each once', () => {
    expect(T.steps.map((s) => s.stage)).toEqual([2, 4, 5]);
    expect([0, 1, 2, 3, 4, 5].map((n) => trialWaiting(won(n).trial).length)).toEqual([0, 0, 1, 1, 2, 3]);
    const byStages = claimTrial(won(TRIAL_STAGES), NOW);
    const byWaves = claimTrial(recordTrial(veteran(), NOW, BALANCE.waves), NOW);
    expect(byStages).not.toBeNull();
    // the same save but for how it was earned
    const earned = { ...byWaves!.save.trial, best: 0, stages: TRIAL_STAGES };
    expect(byStages).toEqual({ ...byWaves!, save: { ...byWaves!.save, trial: earned } });
    expect(claimTrial(byStages!.save, NOW)).toBeNull();
  });

  it('counts what the open field reached as stages, and pays no milestone twice for it', () => {
    const at = (wave: number) => trialStagesWon(recordTrial(veteran(), NOW, wave).trial);
    expect([0, 19, 20, 34, 35, 49, 50].map(at)).toEqual([0, 0, 2, 2, 4, 4, 5]);
    const paid = claimTrial(recordTrial(veteran(), NOW, 36), NOW)!.save;
    expect(trialStage(paid, NOW)).toBe(5);
    expect(trialWaiting(paid.trial)).toEqual([]);
    expect(trialWaiting(recordTrialStage(paid, NOW, 5).trial)).toEqual([2]);
  });

  it('keeps the stages through the save and a merge, and drops them with the season', () => {
    expect(parseSave(JSON.stringify(won(3))).trial.stages).toBe(3);
    expect(parseTrial({ season: 1, stages: 99 }).stages).toBe(TRIAL_STAGES);
    for (const bad of [0, -1, 'x', null, NaN]) expect(parseTrial({ season: 1, stages: bad })).not.toHaveProperty('stages');
    expect(mergeTrial(won(1).trial, won(4).trial).stages).toBe(4);
    expect(mergeTrial(won(4).trial, veteran().trial).stages).toBe(4);
    expect(mergeTrial(won(4).trial, { ...newTrial(), season: 2 })).toEqual({ ...newTrial(), season: 2 });
    expect(thisTrial(won(4), inSeason(2))).not.toHaveProperty('stages');
  });
});
