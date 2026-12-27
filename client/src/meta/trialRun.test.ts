import { stageConfig } from '@hk/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { newSave } from './save';
import { setStagesLive } from './stagesLive';
import { recordTrialStage, trialChapter, trialMutator } from './trial';
import { isTrialRun, trialRun } from './trialRun';

const NOW = Date.UTC(2026, 11, 7, 12);

describe('a season trial run', () => {
  afterEach(() => setStagesLive(false));

  it('is hard with the season mutator and no revives, on the player loadout', () => {
    const save = { ...newSave(), cleared: BALANCE.chapters, monk: 'novice' as const };
    const r = trialRun(save, NOW);
    expect(r).toMatchObject({ hard: true, mutator: trialMutator(save, NOW), revives: 0, waves: BALANCE.waves, monk: 'novice',
      firstRun: false });
    expect(isTrialRun({ hard: !!r.hard, mutator: r.mutator, arena: false })).toBe(true);
  });

  it('as yard stages is the next stage of the same chapter, laid out as the engine does', () => {
    const save = { ...newSave(), cleared: BALANCE.chapters };
    const open = trialRun(save, NOW);
    for (const k of ['yard', 'stage']) expect(open).not.toHaveProperty(k);
    setStagesLive(true);
    const chapter = trialChapter(save);
    expect(trialRun(save, NOW)).toEqual({ ...open, ...stageConfig(chapter, 1) });
    const second = trialRun(recordTrialStage(save, NOW, 1), NOW);
    expect(second).toEqual({ ...open, ...stageConfig(chapter, 2) });
    expect(isTrialRun({ hard: !!second.hard, mutator: second.mutator, arena: false })).toBe(true);
  });

  it('is told apart from the other runs by its config', () => {
    const m = BALANCE.trial.mutators[0];
    expect(isTrialRun({ hard: true, mutator: undefined, arena: false })).toBe(false); // a hard chapter
    expect(isTrialRun({ hard: false, mutator: m, arena: false })).toBe(false); // a challenge
    expect(isTrialRun({ hard: true, mutator: m, arena: true })).toBe(false);
  });
});
