import { endlessRun, stageConfig, SUTRA_IDS, techniqueOf, type SimState, type YardMode } from '@hk/engine';
import { withDye, setupOf, type RunSetup } from '../../../game/runSetup';
import { isFirstStage, type StagePick } from '../../../game/scene';
import { BALANCE } from '../../../meta/balance';
import { arenaSetup } from '../../../meta/arenaRun';
import { challengeSetup } from '../../../meta/challenge';
import type { Loadout } from '../../../meta/loadout';
import { formOf } from '../../../meta/mastery';
import { earnedSutras } from '../../../meta/progress';
import type { SavedRun } from '../../../meta/resume';
import type { SaveData } from '../../../meta/save';
import { stageProps } from '../../../net/stageProps';
import { runTechnique } from '../../../meta/techniques';
import type { Challenge } from '@hk/protocol';
import type { RunHost } from './runFlow';

// What RunFlow.start makes of a run before it plays: its setup (a resumed one's, a challenge's,
// the arena's, the trial's or the chapter's from the save) and the run_start it reports.

/** The run RunFlow.start begins. */
export interface StartPick {
  readonly chapter: number;
  readonly hard: boolean;
  /** The chapter run's waves (0: the sandbox's endless horde). */
  readonly waves: number;
  readonly left?: SavedRun;
  /** The challenge it plays, if any. */
  readonly c: Challenge | null;
  readonly arena: boolean;
  /** The yards a run of the prototype plays in, if any (?direct&yard). */
  readonly yard?: YardMode;
  /** The stage it plays (?direct&yard=C-S), if one. */
  readonly stage?: StagePick | null;
  /** The season trial's setup, if it is one. */
  readonly trial: RunSetup | null;
  readonly loadout: Loadout;
}

/** The setup the run `o` plays, dyed as the save says. */
export function runSetupFor(h: RunHost, save: SaveData, o: StartPick): RunSetup {
  const { chapter, waves, left, c, arena, trial } = o;
  const { bonus, freeRevives, inscriptions } = o.loadout;
  const kit = o.stage && h.scene.kit; // a stage's link brings its own gear, not the save's
  return withDye(save, left ? setupOf(left.state.config) : c ? challengeSetup(save, c) : arena ? arenaSetup(save) : trial ?? {
    chapter,
    waves,
    revives: BALANCE.revives + freeRevives,
    relic: h.scene.relic ?? save.relic,
    ...(h.scene.form ? { form: h.scene.form } : formOf(save, h.scene.relic ?? save.relic)),
    sutras: h.scene.sutras ? SUTRA_IDS : kit ? kit.sutras : earnedSutras(save),
    bonus: h.scene.bare ? {} : kit ? kit.bonus : bonus,
    inscriptions: h.scene.bare || kit ? [] : inscriptions,
    hard: o.hard,
    // the engine's first run (its packs, magnet, dealt cards and hand pick) is the short one only,
    // as the client's beats and chests are; a dev start of a long chapter is an ordinary run
    monk: h.scene.monk ?? save.monk,
    firstRun: !save.firstRunDone && waves > 0 && waves < BALANCE.waves,
    // wayside sites, curses and affixed elites (docs/run-variety.md); the engine leaves them off a first run and the sandbox
    variety: true,
    technique: runTechnique(save),
    ...(o.yard && { yard: o.yard }),
    // a stage has its own yards and waves, and only the first of all is a first run (the save's own first, from the lobby)
    ...(o.stage &&
      { ...stageConfig(o.stage.chapter, o.stage.stage), firstRun: isFirstStage(o.stage) && !(o.stage.live && save.firstRunDone) }),
  });
}

/** Reports the start of the fresh run `o` (in `s`); `from` the results' button that started it, `trialing` a season trial's. */
export function trackStart(h: RunHost, save: SaveData, s: SimState, o: StartPick, from: 'again' | 'next' | null, trialing: boolean): void {
  const { chapter, c, arena } = o;
  // the technique the hero did start with: none on a first run, nor a sutra's spell without its sutra
  const technique = techniqueOf(s.config);
  h.net.track('run_start', {
    chapter,
    hard: o.hard,
    waves: s.config.waves,
    ...stageProps(s),
    monk: c?.loadout?.monk ?? h.scene.monk ?? save.monk,
    relic: c?.loadout?.relic ?? h.scene.relic ?? save.relic,
    ...(s.config.form && { form: s.config.form }),
    ...(from && { [from]: true }),
    ...(c && { challenge: c.id }),
    ...(arena && (endlessRun(s.config) ? { endless: true } : { arena })),
    ...(trialing && { trial: true }),
    ...(technique && { technique }),
    ...(s.config.inscriptions?.length ? { inscriptions: s.config.inscriptions.join(',') } : {}),
  });
}
