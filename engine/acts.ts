import { ticks, toFp } from './math/fixed';
import { actOf } from './chapters';

// The acts' rules (docs/design.md "Acts"): every round of the maps is an act, and each act from
// the second adds a rule to the earlier acts' ones. Act 2 (chapters 6–10) is played at night (the
// client's alone), its horde takes in the next map's newcomers and its map's elite comes as a pair;
// act 3 (11–15) gives the elites and bosses affixes; act 4 (16–20) ends on a boss rush. From act 2
// the map bosses learn a move an act (ACTS.leap, geyser, graves). Hard mode
// plays the same rules. Re-exported by config.ts.

export const ACTS = {
  /** The act from which the next map's newcomers join, mixDelay waves after their own map's start. */
  mix: 2,
  mixDelay: 10,
  /** The act from which the map's elite comes as a pair. */
  pairs: 2,
  /** The act from which elites carry eliteAffixes affixes and bosses (mid-bosses too) bossAffixes. */
  affixes: 3,
  eliteAffixes: 1,
  bossAffixes: 2,
  /**
   * The act from which the last wave is a boss rush: the next map's boss (the abbot for the Inner
   * Demon's) and then the map's own; the last chapter has every boss, the Inner Demon last. The ones
   * before the last have rushLeadPercent of their health; each comes rushAfter the one before fell.
   */
  rush: 4,
  rushLeadPercent: 50,
  rushAfter: ticks(1.5),
  /**
   * The acts from which the map bosses have a new move (foes.ts): the abbot's leap (act 2), the
   * carp's geyser chase (act 3) and the witch's graves (act 4).
   */
  leap: 2,
  geyser: 3,
  graves: 4,
};

/** Whether chapter `chapter` plays the rule of act `act` (an ACTS field). */
export function actRule(chapter: number, act: number): boolean {
  return actOf(chapter) >= act;
}

/**
 * The affixes (systems/affixes.ts):
 * - shield: blocks the next hit of any kind, shieldBlocks of them, one more back every shieldRegen;
 * - haste: its cooldowns run hastePercent fast and every hasteHowl it howls like a wolf leader (the mobs around it run fast);
 * - split: every `steps`-th of its health lost (and its fall) sends out splitShards bone crawlers;
 * - explode: every `steps`-th of its health lost (and its fall) sends out a ring of explodeBullets
 *   bullets and marks a circle of explodeRadius on itself, which goes off after the usual warning.
 * Engine 67's three, for elites of a variety run only (variety.ts; systems/affixMoves.ts):
 * - frost: a hero within frostRadius walks at frostPercent of his speed;
 * - mending: once not hurt for mendAfter it regains mendPerMille of its health every second;
 * - blink: every blinkEvery, with the hero over blinkFar away, it marks a circle blinkBeside from
 *   him and appears there blinkWarn later.
 * A foe holds them as a bit mask in AFFIXES order; a run without variety rolls from the first OLD_AFFIXES.
 */
export type Affix = 'shield' | 'haste' | 'split' | 'explode' | 'frost' | 'mending' | 'blink';
export const AFFIXES: readonly Affix[] = ['shield', 'haste', 'split', 'explode', 'frost', 'mending', 'blink'];
export const OLD_AFFIXES = 4;

export const AFFIX = {
  shieldBlocks: 3,
  shieldRegen: ticks(2),
  hastePercent: 150,
  hasteHowl: ticks(5),
  steps: 4,
  splitShards: 3,
  splitSpread: toFp(70),
  explodeBullets: 12,
  explodeRadius: toFp(190),
  frostRadius: toFp(280),
  frostPercent: 75,
  mendAfter: ticks(2),
  mendPerMille: 15,
  blinkEvery: ticks(6),
  blinkFar: toFp(500),
  blinkBeside: toFp(240),
  blinkWarn: ticks(0.9),
};

export function hasAffix(mask: number, a: Affix): boolean {
  return (mask & (1 << AFFIXES.indexOf(a))) !== 0;
}

/** The affixes of mask `mask`, in AFFIXES order. */
export function affixList(mask: number): Affix[] {
  return AFFIXES.filter((a) => hasAffix(mask, a));
}
