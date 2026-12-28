import * as CURRENT from '@hk/engine';
import type { Engine, RunConfig } from '@hk/engine';
import { LIMITS, STAGES, type PickWire, type ReplayWire, type RunEntry } from './protocol';
import { CARD_RULES, CHALLENGE_CAPS, chapterCaps, withinCap, type StatCaps } from './statCaps';

// Re-simulating a challenge or chapter-board run (docs/live-ops.md "Submitting and verifying a run"): the replay
// is stepped to its last tick on the engine it was recorded with (this server's, or one of the
// few before it bundled beside it, engines.ts), and the run counts only if it ends in
// the state the client hashed, with the outcome, wave and level the client claimed. Stepping
// also yields the pick timeline. A Resim steps in slices, so a queue (resimQueue.ts) can run it
// without holding the process for the seconds a long run takes.

export type Verdict = { ok: true; picks: PickWire[] } | { ok: false; why: string };

/** What a re-simulation takes from an engine: an older version's module has the same names (engines.ts). */
export type EngineModule =
  Pick<typeof CURRENT,
    'ENGINE_VERSION' | 'DEFAULT_RUN' | 'MONK_IDS' | 'MUTATOR_IDS' | 'RELIC_IDS' | 'SPELL_IDS' | 'STATS' | 'SUTRA_IDS' | 'TICK_RATE'
      | 'hashState' | 'replayEngine'>
  // engines before 58 have no inscriptions and the older ones no stages or endless yard, so a config carrying them is no run of theirs
  & Partial<Pick<typeof CURRENT, 'validInscriptions' | 'stageConfig' | 'endlessConfig'>>;

/** This server's own engine. */
export const CURRENT_ENGINE: EngineModule = CURRENT;

const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const oneOf = <T extends string>(v: unknown, list: readonly T[]): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

/** What a config may carry besides the rules a kind of ranked run sets (revives, mode, first run, mutator). */
type Common = Omit<RunConfig, 'revives' | 'hard' | 'firstRun' | 'mutator'>;

/**
 * The parts every ranked run shares, or null: one hero, the chapter's waves at most, no
 * stress-test switches, and the player's own relic, monk, sutras and stats from gear and training
 * (whole numbers on known stats, none above what `caps` says a save can reach, statCaps.ts), their technique,
 * a landscape screen's view and the relic's form (docs/mastery.md Part 2; the client is trusted on its rank).
 */
function commonConfig(c: Record<string, unknown>, E: EngineModule, caps: StatCaps, maxWaves: number = LIMITS.waves): Common | null {
  const d = E.DEFAULT_RUN;
  const { MONK_IDS, RELIC_IDS, STATS, SUTRA_IDS } = E;
  // development only: no player picks the plan his yards stand on
  if (c.plan !== undefined) return null;
  if (!isInt(c.seed, 1, 0x7fffffff) || c.players !== 1 || !isInt(c.waves, 1, maxWaves)) return null;
  if (c.mobs !== d.mobs || c.sep !== d.sep || c.queue !== d.queue || c.elite !== true || c.boss !== true || c.threats !== false)
    return null;
  if (c.heroEase !== 379 && c.heroEase !== 1000) return null;
  if (!Array.isArray(c.spells) || c.spells.length !== 0 || c.spellRate !== d.spellRate || c.drops !== 0) return null;
  if (!oneOf(c.relic, RELIC_IDS) || !oneOf(c.monk, MONK_IDS) || !isInt(c.chapter, 1, LIMITS.chapters)) return null;
  const sutras = c.sutras;
  if (!Array.isArray(sutras) || !sutras.every((s) => oneOf(s, SUTRA_IDS)) || new Set(sutras).size !== sutras.length) return null;
  const bonus = c.bonus;
  if (typeof bonus !== 'object' || bonus === null || Array.isArray(bonus)) return null;
  for (const [k, v] of Object.entries(bonus)) if (!oneOf(k, STATS) || !withinCap(caps, k, v)) return null;
  if (c.wide !== undefined && typeof c.wide !== 'boolean') return null;
  // the run variety (engine 67): a chapter run's wayside sites, curse steles and affixed elites; rankedConfig refuses it
  if (c.variety !== undefined && typeof c.variety !== 'boolean') return null;
  // the spell the hero started with (docs/mastery.md "Techniques"); the engine itself refuses one on a first run
  if (c.technique !== undefined && !oneOf(c.technique, E.SPELL_IDS)) return null;
  if (c.form !== undefined && c.form !== 1 && c.form !== 2) return null;
  // engine E's own check (unique known ids, at most its MAX_INSCRIPTIONS); one without any has none
  const ins = c.inscriptions === undefined ? [] : E.validInscriptions?.(c.inscriptions);
  if (!ins) return null;
  // the level-up card actions (engine 59): this server's balance.json rules or none, never a looser set
  if (c.cards !== undefined && !sameCards(c.cards)) return null;
  return {
    seed: c.seed,
    players: 1,
    mobs: d.mobs,
    sep: d.sep,
    queue: d.queue,
    heroEase: c.heroEase,
    elite: true,
    boss: true,
    threats: false,
    spells: [],
    spellRate: d.spellRate,
    drops: 0,
    waves: c.waves,
    relic: c.relic,
    monk: c.monk,
    sutras,
    chapter: c.chapter,
    bonus: bonus,
    // a landscape screen's run; kept off a portrait one, as the client leaves it
    ...(c.wide === true ? { wide: true } : {}),
    // kept off a run without it, as the client leaves it
    ...(c.variety === true ? { variety: true } : {}),
    ...(c.technique !== undefined ? { technique: c.technique as RunConfig['technique'] } : {}),
    // a form run's; kept off a base relic's, as the client leaves it
    ...(c.form === 1 || c.form === 2 ? { form: c.form } : {}),
    // the inscriptions set in the gear; kept off a run without any, as the client leaves them
    ...(ins.length > 0 ? { inscriptions: ins } : {}),
    ...(c.cards !== undefined ? { cards: { ...CARD_RULES } } : {}),
  };
}

function sameCards(v: unknown): boolean {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(CARD_RULES) as (keyof typeof CARD_RULES)[];
  return Object.keys(o).length === keys.length && keys.every((k) => o[k] === CARD_RULES[k]);
}

/** Whether a config is of a run in walled yards: a stage (stageRules), or the engine's sandbox yards, which no player plays. */
const yarded = (c: Record<string, unknown>) => c.yard !== undefined || c.stage !== undefined;

/**
 * What engine `E` sets up for stage `stage` of the chapter `base` plays, or null when the config is not that
 * stage's: its number, walled yards and waves, and no arena.
 */
function stageRules(c: Record<string, unknown>, base: Common, stage: number, E: EngineModule): Partial<RunConfig> | null {
  if (!E.stageConfig || !isInt(stage, 1, STAGES.count) || c.stage !== stage || c.arena !== undefined) return null;
  const rules = E.stageConfig(base.chapter, stage);
  return c.yard === rules.yard && base.waves === rules.waves ? rules : null;
}

/**
 * The replay's config as a RunConfig the challenge run `run` could have had, or null: no revives, normal mode,
 * a known mutator or none, and the run's stage if it names one (which challenge that fits: challenge.ts misfit).
 */
export function rankedConfig(c: Record<string, unknown>, run?: RunEntry, E: EngineModule = CURRENT_ENGINE): RunConfig | null {
  const stage = run?.stage;
  if (stage === undefined && yarded(c)) return null;
  const base = commonConfig(c, E, CHALLENGE_CAPS);
  if (!base || !isInt(c.revives, 0, 0) || c.hard !== false || (c.firstRun !== undefined && c.firstRun !== false)) return null;
  // a challenge is played without the run variety (client runSetup.ts)
  if (base.variety) return null;
  const mutator = c.mutator ?? null;
  if (mutator !== null && !oneOf(mutator, E.MUTATOR_IDS)) return null;
  const rules = stage === undefined ? {} : stageRules(c, base, stage, E);
  return rules && { ...base, ...rules, revives: 0, hard: false, firstRun: false, mutator };
}

/** Revives a chapter run may start with: the one every run has (balance.json `revives`) and the two training gives (`reviveNodes`). */
const CHAPTER_REVIVES = 3;

/**
 * The replay's config as a RunConfig the chapter run `run` could have had, or null: all the
 * chapter's waves, the run's chapter, mode, relic and monk, no mutator, and the revives a player
 * can have; a first run (the fixed seed) is allowed. A stage, arena or endless yard run is read by its own rules.
 */
export function chapterConfig(c: Record<string, unknown>, run: RunEntry, E: EngineModule = CURRENT_ENGINE): RunConfig | null {
  if (run.stage !== undefined) return stageRunConfig(c, run, E);
  if (run.endless) return endlessRunConfig(c, run, E);
  if (yarded(c)) return null;
  if (run.arena || c.arena === true) return run.arena ? arenaConfig(c, run, E) : null;
  // the caps of the run's own chapter and mode (a run claiming another chapter fails below anyway)
  const base = commonConfig(c, E, chapterCaps(run.chapter, run.hard === true));
  if (!base || base.waves !== LIMITS.waves || base.chapter !== run.chapter || base.relic !== run.relic || base.monk !== run.monk)
    return null;
  if (!isInt(c.revives, 0, CHAPTER_REVIVES) || c.hard !== run.hard || (c.mutator ?? null) !== null) return null;
  if (c.firstRun !== undefined && typeof c.firstRun !== 'boolean') return null;
  return { ...base, revives: c.revives, hard: run.hard, firstRun: c.firstRun === true, mutator: null };
}

/**
 * The replay's config as a RunConfig the stage run `run` could have had (docs/yard-design.md), or null:
 * the walled yards of the run's own chapter and stage with their waves, as engine `E` sets them up, and
 * its mode, relic and monk, no mutator, and the stats and revives a chapter run can have. Only the very
 * first stage can be a first run.
 */
function stageRunConfig(c: Record<string, unknown>, run: RunEntry, E: EngineModule = CURRENT_ENGINE): RunConfig | null {
  const { chapter, stage } = run;
  if (stage === undefined) return null;
  const base = commonConfig(c, E, chapterCaps(chapter, run.hard));
  if (!base || base.chapter !== chapter || base.relic !== run.relic || base.monk !== run.monk) return null;
  const rules = stageRules(c, base, stage, E);
  if (!rules) return null;
  if (!isInt(c.revives, 0, CHAPTER_REVIVES) || c.hard !== run.hard || (c.mutator ?? null) !== null) return null;
  if (c.firstRun !== undefined && typeof c.firstRun !== 'boolean') return null;
  if (c.firstRun === true && (chapter !== 1 || stage !== 1 || run.hard)) return null;
  return { ...base, ...rules, revives: c.revives, hard: run.hard, firstRun: c.firstRun === true, mutator: null };
}

/**
 * The replay's config as a RunConfig the arena run `run` could have had, or null: the arena's
 * endless waves on chapter 1, normal mode, no revive, no mutator, the run's relic and monk.
 */
export function arenaConfig(c: Record<string, unknown>, run: RunEntry, E: EngineModule = CURRENT_ENGINE): RunConfig | null {
  const base = c.arena === true ? unendingConfig(c, run, E) : null;
  return base && { ...base, arena: true };
}

/** The same for a run in the endless yard: the arena's rules on the walled yard that engine `E` sets up for it. */
function endlessRunConfig(c: Record<string, unknown>, run: RunEntry, E: EngineModule): RunConfig | null {
  const rules = E.endlessConfig?.();
  if (!rules || c.yard !== rules.yard || c.stage !== undefined || c.arena !== undefined) return null;
  const base = unendingConfig(c, run, E);
  // played as the arena is, without the run variety
  return base && !base.variety ? { ...base, ...rules } : null;
}

/** What a run without end is on any field: see arenaConfig. */
function unendingConfig(c: Record<string, unknown>, run: RunEntry, E: EngineModule): RunConfig | null {
  const base = commonConfig(c, E, CHALLENGE_CAPS, LIMITS.arenaWaves);
  if (!base || base.waves !== LIMITS.arenaWaves || base.chapter !== 1 || base.relic !== run.relic ||
    base.monk !== run.monk) return null;
  if (c.revives !== 0 || c.hard !== false || (c.mutator ?? null) !== null || (c.firstRun !== undefined && c.firstRun !== false))
    return null;
  return { ...base, revives: 0, hard: false, firstRun: false, mutator: null };
}

/** How a kind of run's config is read on engine `E`: rankedConfig for challenges, chapterConfig for every other board. */
export type ConfigFit = (c: Record<string, unknown>, run: RunEntry, E: EngineModule) => RunConfig | null;

const card = (c: { kind: string; id: string }) => `${c.kind}:${c.id}`;

export class Resim {
  readonly picks: PickWire[] = [];
  private readonly engine: Engine | null = null;
  private open: Omit<PickWire, 'took'> | null = null;

  private readonly E: EngineModule | null = null;

  /**
   * `E`: the engine the replay was recorded with, or null when this server has none (verdict
   * `engine`). An older engine that throws is taken for one this server cannot drive (`engine`
   * too, so the run is kept aside), never for a forged run.
   */
  constructor(private readonly replay: ReplayWire, private readonly run: RunEntry, E: EngineModule | null, fit: ConfigFit = rankedConfig) {
    if (!E || E.ENGINE_VERSION !== replay.engine) return;
    try {
      const config = fit(replay.config, run, E);
      this.engine = config ? E.replayEngine({ ...replay, config }) : null;
      this.E = E;
    } catch {
      // on this engine a config it chokes on is the run's fault (`config`)
      if (E === CURRENT_ENGINE) this.E = E;
    }
  }

  /** Steps at most `budget` ticks: the verdict once the replay's end is reached, else null. */
  step(budget: number): Verdict | null {
    if (!this.E) return { ok: false, why: 'engine' };
    const e = this.engine;
    if (!e) return { ok: false, why: 'config' };
    const s = e.state;
    const end = this.replay.tick;
    try {
      for (let n = 0; n < budget && s.tick < end; n++) {
        const p = s.players[0];
        if (p.offer.length > 0 && !this.open) this.open = { tick: s.tick, wave: s.wave, offered: p.offer.map(card) };
        for (const ev of e.advance() ?? []) {
          if (ev.type !== 'pick' || !this.open) continue;
          this.picks.push({ ...this.open, took: this.open.offered.indexOf(card(ev)) });
          this.open = null;
        }
      }
    } catch {
      return { ok: false, why: this.E === CURRENT_ENGINE ? 'crash' : 'engine' };
    }
    return s.tick < end ? null : this.verdict();
  }

  private verdict(): Verdict {
    const s = this.engine!.state;
    const r = this.run;
    const { hashState, TICK_RATE } = this.E!;
    if (hashState(s) !== this.replay.hash) return { ok: false, why: 'hash' };
    if ((s.outcome === 'won') !== r.won || Math.max(1, s.wave) !== r.wave) return { ok: false, why: 'outcome' };
    if (s.players[0].level !== r.level || Math.round((s.tick * 10) / TICK_RATE) !== r.tenths) return { ok: false, why: 'stats' };
    if (r.stage !== undefined && !this.sameStage(s.yard?.stage)) return { ok: false, why: 'outcome' };
    return { ok: true, picks: this.picks };
  }

  /** Whether the replay cleared the yards and took the doors the stage run says it did, where it says. */
  private sameStage(st: { cleared: number; taken: readonly string[] } | null | undefined): boolean {
    const { yards, doors } = this.run;
    return !!st && (yards === undefined || yards === st.cleared) && (doors === undefined || doors.join() === st.taken.join());
  }
}

/** Re-simulates a run in one go (the tests; the queue steps a Resim in slices). */
export function resimulate(replay: ReplayWire, run: RunEntry, E: EngineModule | null = CURRENT_ENGINE,
  fit: ConfigFit = rankedConfig): Verdict {
  const r = new Resim(replay, run, E, fit);
  for (;;) {
    const v = r.step(10_000);
    if (v) return v;
  }
}
