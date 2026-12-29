import type { InscriptionId, Stat, StatBonus } from '@hk/engine';
import { STATS } from '@hk/engine/content';
import { BALANCE } from './balance';
import { gearStats } from './gear';
import { socketed } from './inscriptions';
import { atFrontier } from './progress';
import type { SaveData } from './save';
import { trainingStats } from './training';
import { blessingBonus } from './unlocks';

// What the meta progression sends into a run (docs/design.md "Engine boundary"): the engine
// stats of the worn gear, the training line, the star blessings and, on the first uncleared chapter, the grit of
// the lost tries there and a new player's head start summed into RunConfig.bonus, and training's free revives, which the
// shell offers before the rewarded-ad one, and the inscriptions set in the gear's open sockets.

export interface Loadout {
  bonus: StatBonus;
  freeRevives: number;
  inscriptions: InscriptionId[];
}

/**
 * A run of chapter `chapter` (the lobby's by default) on the given track; `gritStep`: what each lost
 * try there adds (a stage's: BALANCE.stages.grit).
 */
export function loadout(save: SaveData, chapter = save.chapter, hard = save.hard, gritStep = BALANCE.grit.bonus): Loadout {
  const gear = gearStats(save);
  const trained = trainingStats(save);
  const grit = gritBonus(save, chapter, hard, gritStep);
  const novice = noviceBonus(save, chapter, hard);
  const blessed = blessingBonus(save);
  const bonus: Partial<Record<Stat, number>> = {};
  for (const stat of STATS) {
    const n = (gear[stat] ?? 0) + (trained[stat] ?? 0) + (grit[stat] ?? 0) + (novice[stat] ?? 0) + (blessed[stat] ?? 0);
    if (n) bonus[stat] = n;
  }
  return { bonus, freeRevives: trained.revive ?? 0, inscriptions: socketed(save) };
}

/** What the grit adds to a run of chapter `chapter`: only the first uncleared one of the climb has it. */
export function gritBonus(save: SaveData, chapter = save.chapter, hard = save.hard,
  step = BALANCE.grit.bonus): Partial<Record<Stat, number>> {
  if (save.grit === 0 || !atFrontier(save, chapter, hard)) return {};
  const out: Partial<Record<Stat, number>> = {};
  for (const [stat, n] of Object.entries(step) as [Stat, number][]) out[stat] = n * save.grit;
  return out;
}

/**
 * A new player's head start: chapter 1's runs after the first (`runs` counts it) while nothing is
 * cleared yet. The first run goes without: its seed and opening cards make it easy enough already
 * (bots won it 19 of 20 with the bonus, so a first clear taught nothing about the game's pull).
 */
export function noviceBonus(save: SaveData, chapter = save.chapter, hard = save.hard): Partial<Record<Stat, number>> {
  const { runs, bonus } = BALANCE.novice;
  return chapter === 1 && !hard && save.firstRunDone && save.cleared === 0 && save.runs < runs ? { ...bonus } : {};
}
