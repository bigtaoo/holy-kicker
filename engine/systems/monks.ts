import { MONK_STATS, STATS, type MonkId, type StatBonus } from '../content';

// The monks (docs/content.md "Monks"): their stats join the gear's at the bottom of the stat
// stack; each one's Holy Kick is his own (kick.ts, systems/kickMoves.ts).

/** The stats a run brings in: the gear's and training's (`bonus`) and the monk's added up. */
export function monkBonus(bonus: StatBonus, monk: MonkId): StatBonus {
  const own = MONK_STATS[monk];
  const out: Partial<Record<(typeof STATS)[number], number>> = {};
  for (const k of STATS) {
    const v = (bonus[k] ?? 0) + (own[k] ?? 0);
    if (v !== 0) out[k] = v;
  }
  return out;
}
