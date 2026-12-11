import { MONK_IDS } from '@hk/engine/content';
import { BALANCE } from './balance';
import { dyeIndex, grantDye } from './dyes';
import type { SaveData } from './save';
import { THEME } from '../theme';

// The offering lamps (docs/economy.md "Economy", "Offering lamps"; the corgi's beacons): the late
// game's copper sink. Once chapter `opens` is cleared, copper lights lamps one at a time, each dearer
// than the last, up to `count`. Every `titleEvery` lamps gives a title, and a few lamps give a robe
// dye of the never-sold offering tier to every monk (not on the corgi build, which has no dye shop).
// A look and a name only: nothing here reaches the engine, a replay or a board. Pure: save in, save out.

export interface LampBalance {
  /** The chapter whose clear opens the lamps. */
  opens: number;
  /** Lamps in all. */
  count: number;
  /** Lamp k costs base + step·(k−1) copper. */
  base: number;
  step: number;
  /** A title every this many lamps. */
  titleEvery: number;
  /** The lamps that give a robe dye (a BALANCE.dyes.list id), in rising `at`. */
  dyes: { at: number; dye: string }[];
}

const L = BALANCE.lamps;

export function lampsOpen(save: SaveData): boolean {
  return save.cleared >= L.opens;
}

/** What lamp `k` (1-based) costs in copper. */
export function lampPrice(k: number): number {
  return L.base + L.step * (k - 1);
}

/** The copper lamps `from`+1 to `to` cost together. */
export function lampsCost(from: number, to: number): number {
  let sum = 0;
  for (let k = from + 1; k <= to; k++) sum += lampPrice(k);
  return sum;
}

/** Why the next lamp cannot be lit now, null when it can. */
export function lampBlock(save: SaveData): 'closed' | 'done' | 'copper' | null {
  if (!lampsOpen(save)) return 'closed';
  if (save.lamps >= L.count) return 'done';
  return save.copper < lampPrice(save.lamps + 1) ? 'copper' : null;
}

/**
 * Whether the lamps wait on the player (the Lamps tab's dot and a count on the Tasks button): the
 * copper covers every lamp up to the next title (the dye lamps are title lamps), so the dot comes
 * when a visit can earn something, once every `titleEvery` lamps, not whenever the next lamp is affordable.
 */
export function lampWaiting(save: SaveData): boolean {
  const at = nextTitleAt(save.lamps);
  return lampsOpen(save) && at !== null && save.copper >= lampsCost(save.lamps, at);
}

/** The title `lamps` lit earn, 1 for the first, 0 for none yet. */
export function titleRank(lamps: number): number {
  return Math.floor(Math.min(lamps, L.count) / L.titleEvery);
}

/** How many titles the ladder has. */
export function titleCount(): number {
  return Math.floor(L.count / L.titleEvery);
}

/** The lamp that earns the next title, null after the last. */
export function nextTitleAt(lamps: number): number | null {
  const at = (titleRank(lamps) + 1) * L.titleEvery;
  return at <= L.count ? at : null;
}

/** The dye (a BALANCE.dyes.list index) lamp `k` gives, -1 for none. */
export function lampDye(k: number): number {
  const e = L.dyes.find((d) => d.at === k);
  return e ? dyeIndex(e.dye) : -1;
}

/** One lamp lit: the save after, its number, the title it earned (0 for none) and the dye it gave (-1 for none). */
export interface Lit {
  save: SaveData;
  lamp: number;
  title: number;
  dye: number;
}

/** Lights the next lamp; null when lampBlock says no. `dyes` is false on a build without a dye shop. */
export function lightLamp(save: SaveData, dyes = THEME !== 'corgi'): Lit | null {
  if (lampBlock(save)) return null;
  const lamp = save.lamps + 1;
  let out: SaveData = { ...save, copper: save.copper - lampPrice(lamp), lamps: lamp };
  const dye = dyes ? lampDye(lamp) : -1;
  if (dye >= 0) { for (const monk of MONK_IDS) out = grantDye(out, monk, dye); }
  const title = titleRank(lamp) > titleRank(save.lamps) ? titleRank(lamp) : 0;
  return { save: out, lamp, title, dye };
}
