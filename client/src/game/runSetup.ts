import { HERO_EASE_LOCKED, HERO_EASE_SMOOTH, type CardRules, type FormId, type InscriptionId, type MonkId, type MutatorId, type RelicId,
  type RunConfig, type SpellId, type StatBonus, type SutraId, type YardMode } from '@hk/engine';
import { BALANCE } from '../meta/balance';
import { wornDye } from '../meta/dyes';
import type { SaveData } from '../meta/save';
import type { SceneOptions } from './scene';

// What a run is set up with, and the engine config it becomes.

/**
 * What the shell sets a run up with: the chapter, hard mode and its length (0 for the sandbox), revives, the
 * relic, the sutras and the stats from gear and training.
 */
export interface RunSetup {
  chapter: number;
  waves: number;
  revives: number;
  relic: RelicId;
  sutras: readonly SutraId[];
  bonus?: StatBonus;
  hard?: boolean;
  /** The monk played as (the kicker by default); his rig must be loaded (art.ts loadMonkArt). */
  monk?: MonkId;
  /** A new player's first run (the engine's FIRST_RUN). */
  firstRun?: boolean;
  /**
   * Wayside sites, curse steles and the elites' affixes (the engine's RunConfig.variety): a chapter run's, never a
   * challenge's or a trial's.
   */
  variety?: boolean;
  /** A fixed engine seed (a challenge's), over the dev switch's. */
  seed?: number;
  /** A challenge's mutator (the engine's mutators.ts). */
  mutator?: MutatorId | null;
  /** Played on a landscape screen (the engine's RunConfig.wide, viewport.ts wideScreen). */
  wide?: boolean;
  /** Played in the walled arena (the engine's RunConfig.arena, meta/arena.ts). */
  arena?: boolean;
  /** Played in the walled yards (the engine's RunConfig.yard, a prototype behind ?direct&yard). */
  yard?: YardMode;
  /** Which of its chapter's stages those yards are (the engine's RunConfig.stage, stage.ts), 1 to 5. */
  stage?: number;
  /** The spell the hero starts with (the engine's RunConfig.technique, meta/techniques.ts). */
  technique?: SpellId | null;
  /** The relic's form (the engine's RunConfig.form, meta/mastery.ts), none for the base relic. */
  form?: FormId;
  /** The inscriptions set in the gear (meta/inscriptions.ts socketed); none on a weekly. */
  inscriptions?: readonly InscriptionId[];
  /** The robe dye the monk wears (meta/dyes.ts), a look only: never in the engine's config. */
  dye?: string | null;
}

/** `setup` with the dye its monk wears in `save`. */
export function withDye(save: SaveData, setup: RunSetup): RunSetup {
  return { ...setup, dye: wornDye(save, setup.monk ?? 'kicker')?.id ?? null };
}

/** The run's engine seed: the setup's (a challenge's), the dev switch's, the fixed first-run one (BALANCE.firstRun), or a random one. */
export function runSeed(scene: SceneOptions, setup: RunSetup, random = Math.random): number {
  return setup.seed || scene.seed || (setup.firstRun ? BALANCE.firstRun.seed : 1 + Math.floor(random() * 0x7ffffffe));
}

/** The run a scene sets up: what the engine simulates. */
export function runConfig(scene: SceneOptions, seed: number, setup: RunSetup): RunConfig {
  return {
    seed,
    players: 1,
    mobs: scene.mobs,
    sep: scene.sep,
    queue: scene.queue,
    heroEase: scene.cam === 'lock' ? HERO_EASE_LOCKED : HERO_EASE_SMOOTH,
    elite: true,
    boss: scene.boss,
    threats: scene.threats,
    spells: scene.spells,
    spellRate: scene.rate,
    drops: scene.drops,
    waves: setup.waves,
    revives: setup.revives,
    relic: setup.relic,
    sutras: setup.sutras,
    chapter: setup.chapter,
    bonus: setup.bonus ?? {},
    hard: setup.hard ?? false,
    monk: setup.monk ?? 'kicker',
    firstRun: setup.firstRun ?? false,
    mutator: setup.mutator ?? null,
    // left off a portrait run, so its config stays as it was
    ...(setup.wide ? { wide: true } : {}),
    ...(setup.arena ? { arena: true } : {}),
    ...(setup.yard ? { yard: setup.yard } : {}),
    ...(setup.stage ? { stage: setup.stage } : {}),
    ...(setup.variety ? { variety: true } : {}),
    ...(setup.technique ? { technique: setup.technique } : {}),
    ...(setup.form ? { form: setup.form } : {}),
    // left off a run without any, so its config stays as it was
    ...(setup.inscriptions?.length ? { inscriptions: [...setup.inscriptions] } : {}),
    // the level-up card actions (the engine allows none on a first run)
    cards: cardRulesOf(BALANCE.cards),
  };
}

/** The engine's card rules from balance.json "cards". */
function cardRulesOf(c: typeof BALANCE.cards): CardRules {
  return { rerolls: c.rerolls, adRerolls: c.adRerolls, bans: c.bans, skips: c.skips, skipHeal: c.skipHealPercent };
}

/** The setup a run's config was made from (a resumed run's, meta/resume.ts). */
export function setupOf(c: RunConfig): RunSetup {
  return { chapter: c.chapter, waves: c.waves, revives: c.revives, relic: c.relic, sutras: c.sutras, bonus: c.bonus, hard: c.hard,
    monk: c.monk, firstRun: c.firstRun, mutator: c.mutator, wide: c.wide, arena: c.arena, yard: c.yard, stage: c.stage,
    technique: c.technique, form: c.form, inscriptions: c.inscriptions, variety: c.variety };
}
