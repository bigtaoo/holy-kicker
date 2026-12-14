import { EVOLVE_PAIR, type Card, type PassiveId } from '../content';
import type { PlayerCommand } from '../input';
import { cardMonk } from '../monkCards';
import type { Player, SimState } from '../state';
import { actionable, actionsLeft } from '../systems/cardActions';
import { lightsTier } from '../synergy';

// How the bot uses a level-up hand's card actions (systems/cardActions.ts), the plain way a
// player would: it bans a new passive that pairs with nothing it carries (no evolution would
// ever come of it) and lights no tag's tier, rerolls a hand that would only raise passives, and skips a hand of nothing
// but such passives once it has no rerolls left. It never watches an ad. No chance in it, so a
// bot run stays as reproducible as before.

/**
 * A new passive that is no evolution's pair for the relic or a spell `p` has and lights no tier: the least wanted card.
 * Never the monk's own card (monkCards.ts): it pairs with nothing, and banning it threw away the run's perk.
 */
export function idlePassive(p: Player, c: Card): boolean {
  if (c.kind !== 'passive' || p.passives.some((ps) => ps.id === c.id) || cardMonk(c.id) !== null) return false;
  if (lightsTier(p, c.id as PassiveId)) return false;
  return EVOLVE_PAIR[p.relicId] !== c.id && !p.spells.some((sp) => EVOLVE_PAIR[sp.id] === c.id);
}

/** The card action the bot takes on `p`'s open hand this tick, or null to pick a card. */
export function cardHabit(s: SimState, p: Player): Partial<PlayerCommand> | null {
  if (!actionable(p)) return null;
  const left = actionsLeft(s, p);
  const idle = p.offer.findIndex((c) => idlePassive(p, c));
  if (left.bans > 0 && idle >= 0) return { ban: idle };
  // a hand with no evolution, spell or relic level in it only raises passives
  const weak = p.offer.every((c) => c.kind === 'passive');
  if (weak && left.rerolls > 0) return { reroll: true };
  if (left.skips > 0 && p.offer.every((c) => idlePassive(p, c))) return { skip: true };
  return null;
}
