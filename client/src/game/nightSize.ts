import type { NightKind } from '@hk/engine';

// How big the night bosses stand, and where the softshell's eyes land when it is flipped on its
// back (nightView.ts). Pure, so the horde's puppets and the tests read the same numbers.

/** A boss's in-world height, the scene's default `bossSize` (scene.ts). */
export const BOSS_SIZE = 300;

/** Each night boss's height over the scene's `bossSize`. */
export const NIGHT_SCALE: Record<NightKind, number> = { bell: 0.9, turtle: 0.8, ogre: 1.15, puppeteer: 1.8, golem: 1.2 };

/** The puppeteer's puppets keep the size he was drawn at before he grew (engine 66): a horde, not more bosses. */
export const PUPPET_SCALE = 1.1;

/** The flipped softshell: its sheet's y scale (negative: on its back) and how high it is lifted, in its heights. */
export const FLIP_SY = -0.8;
export const FLIP_LIFT = 0.75;

/** The stand-in (the corgi's tinted jiangshi) faces us: two eyes, already where the flip puts them. */
const STAND_IN_EYES: readonly (readonly [number, number])[] = [[-0.13, -0.35], [0.13, -0.35]];

/**
 * Where the flipped body's crossed-out eyes go, in its heights from its feet: the sheet's own baked
 * eyes (`eyes`, from the anchor) through the flip, `side` the sheet's x sign (1 drawn as baked,
 * facing left); the stand-in's otherwise. None for an own sheet baked without eyes.
 */
export function flippedEyes(own: boolean, eyes: readonly (readonly [number, number])[] | undefined, side: number): [number, number][] {
  if (!own) return STAND_IN_EYES.map(([x, y]) => [x, y]);
  return (eyes ?? []).map(([x, y]) => [x * side, -FLIP_LIFT + FLIP_SY * y]);
}
