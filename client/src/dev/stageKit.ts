import type { StatBonus, SutraId } from '@hk/engine';
import type { SceneOptions } from '../game/scene';

/** What a hero brings into a run beside his spells: the stats of his gear and training, and the sutras he has earned. */
export type StageKit = NonNullable<SceneOptions['kit']>;

interface Gear {
  readonly chapters: Readonly<Record<string, { readonly bonus: StatBonus; readonly sutras: readonly string[] }>>;
}

/**
 * Dev: the gear a stage of `chapter` was tuned with (`npm run yard`'s gear=journey), so a stage's link plays at the
 * strength its numbers stand for whatever the save holds. Chapter 1 brings nothing,
 * and the chapters past the last the journey reached bring that one's.
 */
export async function stageKit(chapter: number): Promise<StageKit> {
  const gear: Gear = (await import('../../../build/yardGear.json')).default;
  const last = Math.max(...Object.keys(gear.chapters).map(Number));
  const kit = gear.chapters[Math.min(chapter, last)];
  return { bonus: kit?.bonus ?? {}, sutras: (kit?.sutras ?? []) as SutraId[] };
}
