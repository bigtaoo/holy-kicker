import type { MutatorId } from '@hk/engine';
import { MONK_IDS } from '@hk/engine/content';
import { BALANCE } from './balance';
import { grantDye, seasonDye } from './dyes';
import { payHaul, type Haul } from './haul';
import { seasonOf } from './season';
import { bestChapter, chapterMul, hardOpenAt, isCleared } from './progress';
import type { SaveData } from './save';

// The season trial (docs/economy.md "Season trial"): from the normal chapter 20 clear on, one run
// a season set on the merit path's clock, in hard mode with the season's mutator, on the
// player's furthest hard chapter, with no revives. Its milestones pay once a season: copper,
// jade, and for the clear the season's dye on every monk (dyes.ts) and the season's mark. It
// gives no stars, chests or grit and counts as no hard clear. Tries are free and unlimited.
// As yard stages (docs/yard-design.md section 9, behind meta/stagesLive.ts) the season is that chapter's
// five stages, each opened by winning the one before; what the open field reached counts as stages won.
// Pure: (save, now) in, save out.

interface TrialStep {
  /** Waves the run must reach. */
  wave: number;
  /** The stage that must be won, where the trial is played in yard stages. */
  stage: number;
  /** Copper, times the copper multiplier of the highest cleared stage (as the merit path). */
  copper?: number;
  jade?: number;
  /** The season's dye for every monk, and the season's mark. */
  dye?: boolean;
}

export interface TrialBalance {
  /** The mutator of season s is mutators[s % length]. */
  mutators: MutatorId[];
  /** In rising `wave` and `stage`. */
  steps: TrialStep[];
}

export interface Trial {
  season: number;
  /** The most waves a run of this season's trial reached. */
  best: number;
  /** The stages won in order this season, 1 to 5; left out while none is (always, on the open field). */
  stages?: number;
  /** Bit i: step i was paid this season. */
  claimed: number;
  /** Seasons whose trial was cleared, rising, the latest 64 kept (the marks). */
  cleared: number[];
}

const T = BALANCE.trial;
const MARKS = 64;
/** The trial's stages: the chapter's. */
export const TRIAL_STAGES = BALANCE.stages.perChapter;

export function newTrial(season = 0): Trial {
  return { season, best: 0, claimed: 0, cleared: [] };
}

const count = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** `t` with `stages` won; none is left out, so a save without stages reads as it always did. */
function withStages(t: Trial, stages: number): Trial {
  const { stages: _, ...rest } = t;
  return stages > 0 ? { ...rest, stages } : rest;
}

function marksOf(v: readonly unknown[]): number[] {
  const seasons = v.filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 99999);
  return [...new Set(seasons)].sort((a, b) => a - b).slice(-MARKS);
}

export function parseTrial(v: unknown): Trial {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return newTrial();
  const raw = v as Record<string, unknown>;
  return withStages({
    season: count(raw.season, 99999),
    best: count(raw.best, BALANCE.waves),
    claimed: count(raw.claimed, 2 ** T.steps.length - 1),
    cleared: marksOf(Array.isArray(raw.cleared) ? raw.cleared : []),
  }, count(raw.stages, TRIAL_STAGES));
}

/** Two saves' trials: the same season keeps the more waves and stages and every claim, another the later; the marks of both. */
export function mergeTrial(lead: Trial, other: Trial): Trial {
  const cleared = marksOf([...lead.cleared, ...other.cleared]);
  if (lead.season !== other.season) return { ...(other.season > lead.season ? other : lead), cleared };
  const both = { season: lead.season, best: Math.max(lead.best, other.best), claimed: lead.claimed | other.claimed, cleared };
  return withStages(both, Math.max(lead.stages ?? 0, other.stages ?? 0));
}

export function trialOpen(save: SaveData): boolean {
  return save.cleared >= BALANCE.chapters;
}

/**
 * This season's trial: the stored one, or a fresh one (keeping the marks) once the season has
 * turned. A device clock behind the saved season never takes it back to an earlier one, which
 * would wipe the season's progress on the next save.
 */
export function thisTrial(save: SaveData, now: number): Trial {
  const season = seasonOf(now);
  return save.trial.season >= season ? save.trial : { ...newTrial(season), cleared: save.trial.cleared };
}

/** The mutator this season's trial (thisTrial's) plays with. */
export function trialMutator(save: SaveData, now: number): MutatorId {
  return seasonMutator(thisTrial(save, now).season);
}

export function seasonMutator(season: number): MutatorId {
  return T.mutators[season % T.mutators.length];
}

/** The hard chapter the trial plays: one past the furthest hard clear, within the hard chapters open, at least 1. */
export function trialChapter(save: SaveData): number {
  let open = 1;
  let next = 1;
  for (let c = 1; c <= BALANCE.chapters; c++) {
    if (hardOpenAt(save, c)) open = c;
    if (isCleared(save, c, true)) next = Math.min(BALANCE.chapters, c + 1);
  }
  return Math.max(1, Math.min(open, next));
}

/** What a trial run is set up with on top of the player's own loadout: no revives. */
export function trialSetup(save: SaveData, now: number): { chapter: number; hard: true; mutator: MutatorId; revives: 0; waves: number } {
  return { chapter: trialChapter(save), hard: true, mutator: trialMutator(save, now), revives: 0, waves: BALANCE.waves };
}

/** The save after a trial run that reached `waves`. */
export function recordTrial(save: SaveData, now: number, waves: number): SaveData {
  const t = thisTrial(save, now);
  return { ...save, trial: { ...t, best: Math.max(t.best, Math.min(BALANCE.waves, Math.max(0, Math.floor(waves)))) } };
}

/** The stages of this season's trial that count as won: those won, or what the open field's best wave is worth. */
export function trialStagesWon(t: Trial): number {
  return T.steps.reduce((n, s) => (s.wave <= t.best ? Math.max(n, s.stage) : n), t.stages ?? 0);
}

/** The stage the trial plays next, from 1: the one after those won; the last again once all are. */
export function trialStage(save: SaveData, now: number): number {
  return Math.min(TRIAL_STAGES, trialStagesWon(thisTrial(save, now)) + 1);
}

/**
 * The save after stage `stage` of the trial was won. Only the next one opens another: a stage begun in the season
 * before and won in this one cannot skip those it has not won yet.
 */
export function recordTrialStage(save: SaveData, now: number, stage: number): SaveData {
  const t = thisTrial(save, now);
  return { ...save, trial: stage === trialStagesWon(t) + 1 && stage <= TRIAL_STAGES ? withStages(t, stage) : t };
}

/** Whether step `s` is reached, by the open field's waves or by the stages won. */
export function trialReached(t: Trial, s: TrialStep): boolean {
  return s.wave <= t.best || s.stage <= (t.stages ?? 0);
}

/** Steps reached and not yet paid. */
export function trialWaiting(t: Trial): number[] {
  return T.steps.flatMap((s, i) => (trialReached(t, s) && !(t.claimed & (1 << i)) ? [i] : []));
}

export function trialClaimable(save: SaveData, now: number): number {
  return trialOpen(save) ? trialWaiting(thisTrial(save, now)).length : 0;
}

/** The copper step `i` pays this save. */
export function trialCopper(save: SaveData, i: number): number {
  return Math.round((T.steps[i].copper ?? 0) * chapterMul(bestChapter(save)));
}

/** Pays every step reached and not yet paid; `dye` is the season dye given (-1 for none). Null when none waits. */
export function claimTrial(save: SaveData, now: number): { save: SaveData; haul: Haul; dye: number } | null {
  const t = thisTrial(save, now);
  const steps = trialOpen(save) ? trialWaiting(t) : [];
  if (!steps.length) return null;
  const haul: Haul = {
    copper: steps.reduce((n, i) => n + trialCopper(save, i), 0),
    jade: steps.reduce((n, i) => n + (T.steps[i].jade ?? 0), 0),
    drops: [],
  };
  const clear = steps.some((i) => T.steps[i].dye);
  const dye = clear ? seasonDye(t.season) : -1;
  const claimed = steps.reduce((bits, i) => bits | (1 << i), t.claimed);
  const cleared = clear ? marksOf([...t.cleared, t.season]) : t.cleared;
  let out = payHaul({ ...save, trial: { ...t, claimed, cleared } }, haul);
  if (dye >= 0) { for (const monk of MONK_IDS) out = grantDye(out, monk, dye); }
  return { save: out, haul, dye };
}
