import { SPELL_IDS, type SpellId } from './content';
import type { Player, SimState } from './state';

// Who dealt what (docs/content.md "Build tally"): every point of health a hit takes off a mob,
// an elite or the boss, and every foe felled, is credited to one source of the hitter's build,
// so the pause panel and the results can show each spell's share and run_end can report it.
// A system says whose hits come next (credit) before it deals them; combat.ts books them. Only
// health actually taken counts: a blow past a mob's last point adds nothing.

/** Damage sources, in a fixed order (the index is what Player.dealt and Player.kills hold). */
export const SOURCES = ['relic', ...SPELL_IDS, 'monk', 'kick', 'other', 'map'] as const;
export type Source = (typeof SOURCES)[number];

export const SRC_RELIC = 0;
export const SRC_MONK = SOURCES.indexOf('monk');
export const SRC_KICK = SOURCES.indexOf('kick');
export const SRC_OTHER = SOURCES.indexOf('other');
/** The field itself (hazards.ts): a fuse ghost's blast, gas, the ghost soldiers, a vent, booked to the first hero. */
export const SRC_MAP = SOURCES.indexOf('map');

/** The source index of spell `id`. */
export function spellSource(id: SpellId): number {
  return 1 + SPELL_IDS.indexOf(id);
}

/** A fresh tally: a zero per source. */
export function emptyTally(): number[] {
  return SOURCES.map(() => 0);
}

/** The hits dealt from now on, until the next credit, come from source `src`. */
export function credit(s: SimState, src: number): void {
  s.credit = src;
}

/**
 * Runs `fn` with its hits credited to `src`, then gives the credit back to the source that held it: a
 * blow dealt in the middle of another system's (a kick, a bell breaking, the map striking) books to
 * itself and leaves that system's own hits to it. Inside, `s.credit` tells whose doing a kill is
 * (kick.ts fillCharge: the kick's own kills never fill it).
 */
export function creditTo<T>(s: SimState, src: number, fn: () => T): T {
  const was = s.credit;
  s.credit = src;
  try {
    return fn();
  } finally {
    s.credit = was;
  }
}

/** Books `value` health taken by `by`'s current source. */
export function booked(s: SimState, by: Player, value: number): void {
  if (value > 0) by.dealt[s.credit] += value;
}

/** Books a foe felled by `by`'s current source. */
export function felled(s: SimState, by: Player): void {
  by.kills[s.credit]++;
}

/** The total health `p` took off foes over the run. */
export function totalDealt(p: Player): number {
  let sum = 0;
  for (const v of p.dealt) sum += v;
  return sum;
}
