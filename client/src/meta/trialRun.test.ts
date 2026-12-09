import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { newSave } from './save';
import { trialMutator } from './trial';
import { isTrialRun, trialRun } from './trialRun';

const NOW = Date.UTC(2026, 11, 7, 12);

describe('a season trial run', () => {
  it('is hard with the season mutator and no revives, on the player loadout', () => {
    const save = { ...newSave(), cleared: BALANCE.chapters, monk: 'novice' as const };
    const r = trialRun(save, NOW);
    expect(r).toMatchObject({ hard: true, mutator: trialMutator(save, NOW), revives: 0, waves: BALANCE.waves, monk: 'novice',
      firstRun: false });
    expect(isTrialRun({ hard: !!r.hard, mutator: r.mutator, arena: false })).toBe(true);
  });

  it('is told apart from the other runs by its config', () => {
    const m = BALANCE.trial.mutators[0];
    expect(isTrialRun({ hard: true, mutator: undefined, arena: false })).toBe(false); // a hard chapter
    expect(isTrialRun({ hard: false, mutator: m, arena: false })).toBe(false); // a challenge
    expect(isTrialRun({ hard: true, mutator: m, arena: true })).toBe(false);
  });
});
