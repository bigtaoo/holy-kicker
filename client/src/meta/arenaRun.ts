import type { RunConfig } from '@hk/engine';
import { ARENA } from '@hk/engine/arena';
import { endlessConfig, endlessRun } from '@hk/engine/endless';
import type { RunSetup } from '../game/runSetup';
import type { ArenaScore } from './arena';
import { challengeBonus } from './challenge';
import { socketed } from './inscriptions';
import { formOf } from './mastery';
import { earnedSutras } from './progress';
import type { SaveData } from './save';
import { stagesLive } from './stagesLive';
import { runTechnique } from './techniques';

// What the arena's button plays now: the arena (arena.ts), or the endless yard once the stages are played
// (stagesLive.ts). Apart from arena.ts, which the save and through it the server read.

/** Whether `c` is a run of the arena's button, on either of its fields: no last wave, no revive, never kept for resuming. */
export function arenaRun(c: Pick<RunConfig, 'arena' | 'yard'>): boolean {
  return c.arena === true || endlessRun(c);
}

/** The best on the field the button plays now. */
export function arenaBestOf(save: SaveData): ArenaScore {
  return stagesLive() ? save.endlessBest : save.arenaBest;
}

/** An arena run: the chapter's horde, the worn gear, training and blessings (no grit or novice bonus), and no revive. */
export function arenaSetup(save: SaveData): RunSetup {
  return {
    ...(stagesLive() ? endlessConfig() : { chapter: ARENA.chapter, waves: ARENA.waves, arena: true }),
    revives: 0,
    relic: save.relic,
    sutras: earnedSutras(save),
    bonus: challengeBonus(save),
    hard: false,
    monk: save.monk,
    firstRun: false,
    ...formOf(save),
    technique: runTechnique(save),
    inscriptions: socketed(save),
  };
}
