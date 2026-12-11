import type { SpellId, SutraId } from '@hk/engine';
import { SPELL_IDS, SUTRA_IDS } from '@hk/engine/content';
import type { SaveData } from './save';
import { earnedSutras, type Progressed } from './unlocks';

// Techniques (docs/mastery.md "Part 1"): a spell the hero starts a run with at level 1, picked in
// the lobby by its badge beside the monk. A spell opens as a technique once the Codex has its evolution (a
// sutra's spell only with that sutra earned too), and the first run's results open one more: the
// pick between the two spells that run raised highest. Pure, so it is tested without Pixi.

/** Spells that fill the first run's two cards when it raised fewer than two (a tie goes to the earlier slot). */
const LESSON_FILL: readonly SpellId[] = ['incense', 'cymbal'];

const isSpell = (v: unknown): v is SpellId => SPELL_IDS.includes(v as SpellId);
const needsSutra = (id: SpellId) => SUTRA_IDS.includes(id as SutraId);

/** The techniques open to `save`, in spell order: its Codex's evolved spells (sutra spells with their sutra) and its first run's lesson. */
export function openTechniques(save: Progressed & Pick<SaveData, 'lesson'>): SpellId[] {
  const sutras = earnedSutras(save);
  return SPELL_IDS.filter((id) => {
    if (needsSutra(id) && !sutras.includes(id as SutraId)) return false;
    return id === save.lesson || save.codex.includes(id);
  });
}

/** `raw` as a stored technique: one of `open`, else none. */
export function techniqueOf(raw: unknown, open: readonly SpellId[]): SpellId | null {
  return isSpell(raw) && open.includes(raw) ? raw : null;
}

/** `raw` as a stored lesson: a spell, else none. */
export function lessonOf(raw: unknown): SpellId | null {
  return isSpell(raw) ? raw : null;
}

/**
 * The first run's two cards: the two spells it raised highest (`spells`, as the run ended), the
 * earlier slot first on a tie, the rest filled from LESSON_FILL. A sutra's spell never shows (the
 * first run has none).
 */
export function lessonCards(spells: readonly { id: SpellId; level: number }[]): [SpellId, SpellId] {
  const ranked = spells
    .map((s, i) => ({ ...s, i }))
    .filter((s) => isSpell(s.id) && !needsSutra(s.id))
    .sort((a, b) => b.level - a.level || a.i - b.i)
    .map((s) => s.id);
  const out: SpellId[] = [];
  for (const id of [...ranked, ...LESSON_FILL, ...SPELL_IDS]) {
    if (out.length < 2 && !out.includes(id) && !needsSutra(id)) out.push(id);
  }
  return [out[0], out[1]];
}

/** The technique a run starts with: the save's, if still open, else none. */
export function runTechnique(save: SaveData): SpellId | null {
  return techniqueOf(save.technique, openTechniques(save));
}

/** `save` with `id` taken as its first run's lesson and as the technique for the next run. */
export function takeLesson(save: SaveData, id: SpellId): SaveData {
  return { ...save, lesson: id, technique: id };
}

/** `save` with `id` (one of its open techniques, or null for none) as the technique for the next run. */
export function chooseTechnique(save: SaveData, id: SpellId | null): SaveData {
  return { ...save, technique: id && openTechniques(save).includes(id) ? id : null };
}
