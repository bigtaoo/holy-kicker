import type { FormId, RelicId } from '@hk/engine';
import { RELIC_IDS } from '@hk/engine/relics';
import { BALANCE } from './balance';
import type { SaveData } from './save';

// Relic mastery (docs/mastery.md Part 2): the waves cleared with each relic, in chapter runs and
// daily challenges (not the weekly, not the arena), count towards its ranks. Rank 1 opens the
// relic's form A, rank 2 its form B, rank 3 masters it: a gold rim on its icon and jade once.
// The form picked for each relic is kept in the save and played whenever it is still open.

export interface MasteryBalance {
  /** Waves cleared with a relic for ranks 1, 2 and 3. */
  ranks: number[];
  /** Jade paid once when a relic reaches the last rank. */
  jade: number;
}

/** Waves per relic; a relic never played is 0. */
export type Mastery = Record<RelicId, number>;
/** The form picked per relic: 0 the base relic, 1 form A, 2 form B. */
export type Forms = Record<RelicId, 0 | FormId>;

export const MASTERED = 3;

const per = <T>(f: (id: RelicId) => T): Record<RelicId, T> => Object.fromEntries(RELIC_IDS.map((id) => [id, f(id)])) as Record<RelicId, T>;

export function newMastery(): Mastery {
  return per(() => 0);
}

export function newForms(): Forms {
  return per(() => 0);
}

const raw = (
  v: unknown,
): Record<string, unknown> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** The stored waves per relic: whole numbers from 0, anything else as none. */
export function parseMastery(v: unknown): Mastery {
  const r = raw(v);
  return per((id) => {
    const n = r[id];
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(n))) : 0;
  });
}

/** The stored form per relic: 1 or 2, anything else the base relic. */
export function parseForms(v: unknown): Forms {
  const r = raw(v);
  return per((id) => (r[id] === 1 || r[id] === 2 ? r[id] : 0));
}

/** Two saves' waves: the larger count per relic. */
export function mergeMastery(a: Mastery, b: Mastery): Mastery {
  return per((id) => Math.max(a[id], b[id]));
}

/** The rank `waves` reach, 0..MASTERED. */
export function rankFor(waves: number): number {
  return BALANCE.mastery.ranks.filter((need) => waves >= need).length;
}

export function rankOf(save: Pick<SaveData, 'mastery'>, relic: RelicId): number {
  return rankFor(save.mastery[relic]);
}

/** Whether `relic` may be played in `form` (the base relic always). */
export function formOpen(save: Pick<SaveData, 'mastery'>, relic: RelicId, form: 0 | FormId): boolean {
  return rankOf(save, relic) >= form;
}

export function mastered(save: SaveData, relic: RelicId): boolean {
  return rankOf(save, relic) >= MASTERED;
}

/** The form a run with `relic` plays: the picked one while it is open, else none (the base relic). */
export function chosenForm(save: SaveData, relic: RelicId): FormId | undefined {
  const f = save.forms[relic];
  return f && formOpen(save, relic, f) ? f : undefined;
}

/** The worn relic's form as a run setup's field: none for the base relic (meta/challenge.ts, arena.ts, ui/shell/run/runFlow.ts). */
export function formOf(save: SaveData, relic: RelicId = save.relic): { form?: FormId } {
  const form = chosenForm(save, relic);
  return form ? { form } : {};
}

/** `save` with `form` picked for `relic`; a locked form changes nothing. */
export function chooseForm(save: SaveData, relic: RelicId, form: 0 | FormId): SaveData {
  if (!formOpen(save, relic, form) || save.forms[relic] === form) return save;
  return { ...save, forms: { ...save.forms, [relic]: form } };
}

/** The waves a rank needs, for its goal line. */
export function rankWaves(rank: number): number {
  return BALANCE.mastery.ranks[rank - 1];
}

/**
 * `save` after a run with `relic` cleared `waves` (a chapter run or a daily challenge): the waves
 * counted, and the mastery jade paid when the relic reaches its last rank. The rank-ups show as
 * unlocks (unlocks.ts newUnlocks).
 */
export function noteMastery(save: SaveData, relic: RelicId, waves: number): SaveData {
  const n = Math.max(0, Math.floor(waves));
  if (!n) return save;
  const next = { ...save, mastery: { ...save.mastery, [relic]: save.mastery[relic] + n } };
  if (rankOf(next, relic) >= MASTERED && rankOf(save, relic) < MASTERED) next.jade += BALANCE.mastery.jade;
  return next;
}

/** The ranks each relic reached between two saves, lowest first. */
export function rankUps(before: SaveData, after: SaveData): { relic: RelicId; rank: number }[] {
  const out: { relic: RelicId; rank: number }[] = [];
  for (const relic of RELIC_IDS) for (let r = rankOf(before, relic) + 1; r <= rankOf(after, relic); r++) out.push({ relic, rank: r });
  return out;
}

/** One row of a relic's form picker (ui/gear/formPanel.ts): open or not, the one in play, the rank that opens it. */
export interface FormChoice {
  form: 0 | FormId;
  open: boolean;
  chosen: boolean;
}

export function formChoices(save: SaveData, relic: RelicId): FormChoice[] {
  const playing = chosenForm(save, relic) ?? 0;
  return ([0, 1, 2] as const).map((form) => ({ form, open: formOpen(save, relic, form), chosen: form === playing }));
}

/** Where a relic's mastery stands: its rank, its waves and the next rank's goal (null once mastered). */
export function masteryProgress(save: SaveData, relic: RelicId): { rank: number; waves: number; goal: number | null } {
  const rank = rankOf(save, relic);
  return { rank, waves: save.mastery[relic], goal: rank >= MASTERED ? null : rankWaves(rank + 1) };
}
