import type { RunConfig } from '@hk/engine';
import type { RunSetup } from '../game/runSetup';
import { BALANCE } from './balance';
import { challengeBonus } from './challenge';
import { socketed } from './inscriptions';
import { formOf } from './mastery';
import { earnedSutras } from './progress';
import type { SaveData } from './save';
import { runTechnique } from './techniques';
import { trialSetup } from './trial';

// A season trial run (trial.ts) as the game sets it up: the player's own loadout as a daily
// challenge has it (gear, training, blessings, inscriptions; no grit or head start, so a
// season's bar is the same however many tries it took), in hard mode with the season's
// mutator, with no revives. Apart from trial.ts, which the save reads.

export function trialRun(save: SaveData, now: number): RunSetup {
  const t = trialSetup(save, now);
  return {
    chapter: t.chapter,
    waves: t.waves,
    revives: t.revives,
    hard: t.hard,
    mutator: t.mutator,
    relic: save.relic,
    sutras: earnedSutras(save),
    bonus: challengeBonus(save),
    monk: save.monk,
    firstRun: false,
    technique: runTechnique(save),
    ...formOf(save),
    inscriptions: socketed(save),
  };
}

/**
 * Whether a run's config is a trial's: hard mode with a mutator (a challenge's mutator plays on the normal
 * track, no chapter run has one).
 */
export function isTrialRun(c: Pick<RunConfig, 'hard' | 'mutator' | 'arena'>): boolean {
  return c.hard && !!c.mutator && !c.arena && BALANCE.trial.mutators.includes(c.mutator);
}
