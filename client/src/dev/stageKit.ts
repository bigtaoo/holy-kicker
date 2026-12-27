import type { StatBonus, SutraId } from '@hk/engine';
import type { SceneOptions } from '../game/scene';

/** What a hero brings into a run beside his spells: the stats of his gear and training, and the sutras he has earned. */
export type StageKit = NonNullable<SceneOptions['kit']>;

interface Gear {
  readonly stages: Readonly<Record<string, { readonly bonus: StatBonus; readonly sutras: readonly string[] }>>;
}

/**
 * Dev: the gear stage `stage` of `chapter` was tuned with (`npm run yard`'s gear=journey), so a stage's link plays at the
 * strength its numbers stand for whatever the save holds. The first stage of all has what a new save holds, and past the last
 * chapter the last one's hero comes.
 */
export async function stageKit(chapter: number, stage: number): Promise<StageKit> {
  const gear: Gear = (await import('../../../build/yardGear.json')).default;
  const kit = gear.stages[`${chapter}-${stage}`] ?? Object.values(gear.stages).at(-1);
  return { bonus: kit?.bonus ?? {}, sutras: (kit?.sutras ?? []) as SutraId[] };
}
