import { ENGINE_VERSION, MONK_IDS, MUTATOR_IDS, RELIC_IDS, SUTRA_IDS } from '@hk/engine';
import { CHALLENGE_ID, DAILY_WAVES, DAY_MS, LATE_MS, STAGES, WEEK_MS, dailyChallenge, dailySeed, weekIdOf, weekStart, ymdOf, type Challenge,
  type ChallengeLoadout, type ReplayWire, type RunEntry } from './protocol';
import { rankedConfig } from './resim';
import { WEEKLIES } from './weeklies';

export { DAILY_WAVES, DAY_MS, LATE_MS, WEEK_MS, dailySeed, weekIdOf, weekStart, ymdOf };

// The challenge list (docs/live-ops.md "Challenges"). A daily is a formula of its UTC day, so
// there is nothing to store or schedule: every server answers the same record for the same
// day. A weekly runs Monday 00:00 UTC to Monday with a fixed loadout, picked by hand in
// weeklies.ts or, for a week without one there, from a rotation by week.
//
// Both have two forms: an open field, or a stage of the chapter (docs/yard-design.md section 9), the daily
// its second and the weekly its last. Which one a client is listed, and its run held against, goes by its engine.

/**
 * The first ENGINE_VERSION whose clients play stage challenges; null: none does, and every client is listed
 * open fields. Set it to the new ENGINE_VERSION in the very push that raises it (server/README.md "Stage
 * challenges"): boards are per engine, so on one engine a board must never have held the other form.
 */
export const STAGE_CHALLENGES_FROM: number | null = null;

/** Whether a client on `engine` (null: it named none, as every one before stages) gets the stage form. */
export function playsStages(engine: number | null, from: number | null = STAGE_CHALLENGES_FROM): boolean {
  return from !== null && engine !== null && engine >= from && ENGINE_VERSION >= from;
}

/** The daily of the UTC day `ms` falls on (on an open field it ends as a win on wave 20's mid-boss, about 5 minutes). */
export function dailyOf(ms: number, engine = ENGINE_VERSION, stages = false): Challenge {
  return dailyChallenge(ms, engine, MUTATOR_IDS, stages);
}

/** An open-field weekly's waves: one full chapter run. */
const WEEKLY_WAVES = 50;
/** The stage a stage weekly plays: the chapter's last, its boss. */
const WEEKLY_STAGE = STAGES.count;

/**
 * A week's loadout when weeklies.ts has none: relics, monks, left-out sutras and chapters cycling at different lengths.
 * To pick again with the stages' numbers (Y3): these were picked for 50 waves on an open field. Once the stages'
 * numbers stand, measure which of them a boss stage can be cleared with, without gear, and pick again before
 * STAGE_CHALLENGES_FROM is set (weeklies.ts too).
 */
export function rotationLoadout(start: number): ChallengeLoadout {
  const i = Math.floor((start + 3 * DAY_MS) / WEEK_MS);
  const out = SUTRA_IDS[i % SUTRA_IDS.length];
  return {
    relic: RELIC_IDS[i % RELIC_IDS.length],
    monk: MONK_IDS[i % MONK_IDS.length],
    sutras: SUTRA_IDS.filter((s) => s !== out),
    chapter: 1 + (Math.floor(i / 2) % 5),
  };
}

/** The weekly of the week `ms` falls in: the hand-picked record if there is one (its mutator too), else the rotation's (none). */
export function weeklyOf(ms: number, engine = ENGINE_VERSION, stages = false): Challenge {
  const start = weekStart(ms);
  const id = weekIdOf(start);
  const picked = WEEKLIES[id];
  const loadout = picked
    ? { relic: picked.relic, monk: picked.monk, sutras: [...picked.sutras], chapter: picked.chapter }
    : rotationLoadout(start);
  const seed = picked?.seed ?? dailySeed(0x40000000 + Number(id.slice(1, 5)) * 100 + Number(id.slice(6)));
  return { id, kind: 'weekly', start, end: start + WEEK_MS, seed, chapter: loadout.chapter,
    ...(stages ? { stage: WEEKLY_STAGE, waves: STAGES.waves } : { waves: WEEKLY_WAVES }), mutator: picked?.mutator ?? null, loadout,
    engine };
}

/** The challenges open at `now`, in their stage form for a client that plays it (`playsStages`). */
export function openChallenges(now: number, stages = false): Challenge[] {
  return [dailyOf(now, ENGINE_VERSION, stages), weeklyOf(now, ENGINE_VERSION, stages)];
}

/** The challenge `id` names, if a run may still be sent for it at `now` (open, or closed under LATE_MS ago). */
export function challengeFor(id: string, now: number, stages = false): Challenge | null {
  if (!CHALLENGE_ID.test(id)) return null;
  const of = id.startsWith('w') ? weeklyOf : dailyOf;
  for (const at of [now, now - LATE_MS]) {
    const c = of(at, ENGINE_VERSION, stages);
    if (c.id === id && now < c.end + LATE_MS) return c;
  }
  return null;
}

/**
 * Why a run and its replay cannot be a run of `c`, or null when they can (the cheap checks
 * before any re-simulation): the engine version, the seed, the mutator, no revives, the challenge's
 * waves from the start (a win on its last), the run's own fields matching its config, and a weekly's loadout
 * whole: its relic, monk and sutras, and no gear, training, technique or relic form. The stage must be the
 * record's (none on an open field), and a stage run's whole config one the re-simulation would take, since a
 * run outside the board's top enters without one.
 */
export function misfit(c: Challenge, run: RunEntry, replay: ReplayWire): string | null {
  const cfg = replay.config;
  if (replay.engine !== c.engine) return 'engine';
  if (run.stage !== c.stage || cfg.stage !== c.stage || (c.stage === undefined && cfg.yard !== undefined)) return 'stage';
  if (cfg.seed !== c.seed) return 'seed';
  if ((cfg.mutator ?? null) !== c.mutator) return 'mutator';
  if (cfg.revives !== 0) return 'revives';
  if (cfg.waves !== c.waves || replay.wave !== 1 || (run.won && run.wave !== c.waves)) return 'waves';
  if (run.hard || cfg.hard !== false || cfg.firstRun === true) return 'mode';
  if (cfg.chapter !== run.chapter || (c.chapter !== 'furthest' && c.chapter !== run.chapter)) return 'chapter';
  if (cfg.relic !== run.relic || cfg.monk !== run.monk) return 'loadout';
  const l = c.loadout;
  if (l) {
    if (cfg.relic !== l.relic || cfg.monk !== l.monk || cfg.form !== undefined) return 'loadout';
    const sutras = Array.isArray(cfg.sutras) ? cfg.sutras : [];
    if (sutras.length !== l.sutras.length || !l.sutras.every((s) => sutras.includes(s))) return 'loadout';
    const bonus = cfg.bonus && typeof cfg.bonus === 'object' ? Object.values(cfg.bonus) : [1];
    if (bonus.some((n) => n !== 0)) return 'loadout';
    // a weekly is the same for everyone: no technique
    if (cfg.technique !== undefined) return 'loadout';
    // a weekly's loadout is the same for everyone: no inscriptions
    if (Array.isArray(cfg.inscriptions) && cfg.inscriptions.length > 0) return 'loadout';
  }
  return c.stage !== undefined && !rankedConfig(cfg, run) ? 'config' : null;
}
