import type { PassiveId, Player, SpellId, Tag } from '@hk/engine';
import { KICK } from '@hk/engine/kick';
import { TICK_RATE } from '@hk/engine/math/fixed';
import { countWith, lightsTier, SYNERGY, TAG_IDS, TAGS, tagCount, tierAt } from '@hk/engine/synergy';
import { t } from '../../i18n';

// What the tags say on screen (docs/cards.md): the chips on a level-up card (the tag's glyph and how
// many of it the build holds once the card is taken, out of the tier it reaches or heads for), the build
// page's rows (each tag held, its count out of the next tier) and the bonuses lit. Pure: no Pixi.

export interface TagChip {
  tag: Tag;
  /** Cards of the tag held (on a card: once it is taken). */
  n: number;
  /** The tier's threshold the count heads for or, on a card that reaches it, has reached; null past the last. */
  goal: number | null;
  /** Taking the card lights a tier of this tag (the chip glows gold). */
  lights: boolean;
  /** The highest tier the count lights (0, 1 or 2). */
  tier: number;
}

const goalFrom = (n: number, reached: boolean): number | null => SYNERGY.tiers.find((at) => (reached ? at >= n : at > n)) ?? null;

/** "3/4", or the count alone past the last tier. */
export function progressText(c: TagChip): string {
  return c.goal === null ? String(c.n) : `${c.n}/${c.goal}`;
}

/** The chips of a spell's or passive's card for player p. */
export function cardTags(id: SpellId | PassiveId, p: Player): TagChip[] {
  const lightsAny = lightsTier(p, id);
  return TAGS[id].map((tag) => {
    const n = countWith(p, tag, id);
    const lights = lightsAny && tierAt(n) > tierAt(tagCount(p, tag));
    return { tag, n, goal: goalFrom(n, lights), lights, tier: tierAt(n) };
  });
}

/** Each tag p holds a card of, most first (then the tags' own order). */
export function synergyRows(p: Player): TagChip[] {
  return TAG_IDS.map((tag) => {
    const n = tagCount(p, tag);
    return { tag, n, goal: goalFrom(n, false), lights: false, tier: tierAt(n) };
  }).filter((r) => r.n > 0).sort((a, b) => b.n - a.n || TAG_IDS.indexOf(a.tag) - TAG_IDS.indexOf(b.tag));
}

/** A tag's name in the player's language. */
export const tagName = (tag: Tag): string => t(`synergy.tag.${tag}`);

/** The bonus tier `tier` (1 or 2) of `tag` gives, in words. */
export function bonusLine(tag: Tag, tier: number): string {
  if (tier === 1) return t('synergy.two', { tag: tagName(tag), n: SYNERGY.tagPercent });
  if (tag === 'thunder') return t('synergy.four.thunder', { s: SYNERGY.thunderStun / TICK_RATE });
  if (tag === 'light') return t('synergy.four.light', { n: SYNERGY.lightZenPercent });
  if (tag === 'kungfu')
    return t('synergy.four.kungfu', { n: Math.round(((KICK.full - SYNERGY.kungfuFull) * 100) / KICK.full), m: SYNERGY.kungfuKickPercent });
  if (tag === 'guard') return t('synergy.four.guard', { n: SYNERGY.guardPercent });
  return t(`synergy.four.${tag}`);
}

/** Every bonus the rows light, the tags' tiers in turn. */
export function litLines(rows: readonly TagChip[]): { tag: Tag; line: string }[] {
  return rows.flatMap((r) => [1, 2].filter((tier) => r.tier >= tier).map((tier) => ({ tag: r.tag, line: bonusLine(r.tag, tier) })));
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Tier `tier` (1 or 2) by its threshold in Roman figures, as docs/cards.md names them: II, IV. */
export const tierMark = (tier: number): string => ROMAN[SYNERGY.tiers[tier - 1]] ?? String(tier);

/** The tiers p's tags light now, so a pick can tell which rose. */
export const tiersOf = (p: Player): number[] => TAG_IDS.map((tag) => tierAt(tagCount(p, tag)));

/** The toasts for the tiers that rose from `before` (tiersOf) to p's build now. */
export function litToasts(before: readonly number[], p: Player): string[] {
  const now = tiersOf(p);
  return TAG_IDS.filter((_, i) => now[i] > (before[i] ?? 0)).map((tag) =>
    t('synergy.lit', { tag: tagName(tag), tier: tierMark(now[TAG_IDS.indexOf(tag)]) })
  );
}
