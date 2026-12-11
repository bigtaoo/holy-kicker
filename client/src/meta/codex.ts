import type { PassiveId, Player, RelicId, SpellId, SutraId } from '@hk/engine';
import { EVOLVE_PAIR, SUTRA_IDS } from '@hk/engine/content';
import { RELIC_IDS } from '@hk/engine/relics';

// The Codex (docs/content.md "Evolution"): every evolution and awakening the player has
// pulled off at least once. The save keeps their ids; a run reports what it evolved and the
// first ones are recorded when it is settled. Pure, so it is tested without Pixi.

import { mergeFoes } from './foes';
import type { SaveData } from './save';

/** What any played run reports for the Codex: its evolutions and the enemies it met (foes.ts). */
export interface RunFinds {
  evolved?: readonly unknown[];
  foes?: readonly unknown[];
}

/** The totals a played run adds to `save` whatever its mode: one more run, its kills, its evolutions and enemies in the Codex. */
export function countRun(save: SaveData, run: { kills: number } & RunFinds): Pick<SaveData, 'runs' | 'kills' | 'codex' | 'foes'> {
  return { runs: save.runs + 1, kills: save.kills + Math.max(0, Math.floor(run.kills)), ...codexOf(save, run) };
}

/** The two Codex lists of `save` with what `run` found. */
export function codexOf(save: SaveData, run: RunFinds): Pick<SaveData, 'codex' | 'foes'> {
  return { codex: mergeCodex(save.codex, run.evolved), foes: mergeFoes(save.foes, run.foes) };
}

export type EvolveId = SpellId | RelicId;

/** Every entry in Codex order: the relics' awakenings, then the spells' evolutions. */
export const EVOLVE_IDS = Object.keys(EVOLVE_PAIR) as EvolveId[];

export interface CodexEntry {
  id: EvolveId;
  found: boolean;
  /** The passive it evolves with. */
  pair: PassiveId;
  relic: boolean;
  /** The sutra the spell still waits for (it is not in the run's pool yet), or null. */
  sutra: SutraId | null;
}

/** What this player has evolved or awakened so far in the run. */
export function evolvedIn(p: Player): EvolveId[] {
  const out: EvolveId[] = p.awakened ? [p.relicId] : [];
  for (const sp of p.spells) if (sp.evolved) out.push(sp.id);
  return out;
}

/** `known` plus `more`, unknown ids dropped, in Codex order. */
export function mergeCodex(known: readonly unknown[], more: readonly unknown[] = []): EvolveId[] {
  return EVOLVE_IDS.filter((id) => known.includes(id) || more.includes(id));
}

/** Every entry; `sutras` are the ones the player has earned. */
export function codexEntries(found: readonly EvolveId[], sutras: readonly SutraId[] = SUTRA_IDS): CodexEntry[] {
  return EVOLVE_IDS.map((id) => ({
    id,
    found: found.includes(id),
    pair: EVOLVE_PAIR[id],
    relic: RELIC_IDS.includes(id as RelicId),
    sutra: SUTRA_IDS.includes(id as SutraId) && !sutras.includes(id as SutraId) ? (id as SutraId) : null,
  }));
}
