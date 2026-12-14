import { PASSIVE_IDS, SPELL_IDS, type PassiveId, type SpellId } from './content';
import { ticks, toFp } from './math/fixed';
import type { Player } from './player';
import { SOURCES } from './tally';

// Tags and synergies (docs/cards.md, engine 65): every spell and passive carries one or two tags;
// the count of a tag is the number of different spells and passives the hero holds that carry it,
// at any level. Tiers light at SYNERGY.tiers and stay lit for the run (cards are never removed).
// This module only counts; the effects are read where they apply (systems/synergyHits.ts for the
// damage, combat.ts for Fire's burst and Thunder's stun, spells.ts and sutras.ts for Light, kick.ts
// for Kung Fu, systems/guardians.ts for the Guardians).

export type Tag = 'fire' | 'thunder' | 'light' | 'arms' | 'kungfu' | 'guard';
export const TAG_IDS: readonly Tag[] = ['fire', 'thunder', 'light', 'arms', 'kungfu', 'guard'];

/** The tags of every spell and passive (docs/cards.md "Card table"). */
export const TAGS: Readonly<Record<SpellId | PassiveId, readonly Tag[]>> = {
  palm: ['light'],
  bolt: ['thunder'],
  incense: ['fire'],
  bell: ['kungfu'],
  cymbal: ['arms'],
  lotus: ['light'],
  halo: ['light'],
  roar: ['kungfu', 'thunder'],
  talisman: ['arms'],
  bomb: ['fire', 'thunder'],
  knives: ['arms'],
  lions: ['guard'],
  wooden: ['guard', 'kungfu'],
  lanterns: ['fire'],
  calm: ['light'],
  iron: ['kungfu'],
  legs: ['kungfu'],
  eye: ['light'],
  rice: ['fire'],
  wrath: ['thunder', 'arms'],
  karma: ['guard'],
  focus: ['arms'],
  oil: ['fire'],
  quell: ['thunder', 'guard'],
  vow: ['guard'],
  inch: ['arms'],
  stomp: ['kungfu'],
  wind: ['kungfu'],
};

/** The spells that are summons (the Guardians' tier 4 and Temple Vow raise them). */
export const SUMMON_SPELLS: readonly SpellId[] = ['lions', 'wooden'];

/** Every synergy number (docs/cards.md "Synergy table"); G2 and later tuning change them here. */
export const SYNERGY = {
  /** Cards of a tag that light tier 1 (shown as II) and tier 2 (IV). */
  tiers: [2, 4] as readonly number[],
  /** Tier 2: the tag's spells deal this much more, percent (a spell with two lit tags gets both). */
  tagPercent: 15,
  /** Fire IV: a mob a fire spell fells bursts, this share of a hit within this radius. */
  fireBurstPercent: 60,
  fireBurstRadius: toFp(120),
  /** Thunder IV: a thunder spell's hit stuns a mob this long, at most once every `stunEvery`; never the elite or the boss. */
  thunderStun: ticks(0.4),
  thunderStunEvery: ticks(1.5),
  /** Light IV: in Zen, light spells recharge this much faster, percent (the halo turns faster by as much). */
  lightZenPercent: 30,
  /** Kung Fu IV: the Holy Kick fills at this charge (KICK.full otherwise) and hits this much harder, percent. */
  kungfuFull: 32,
  kungfuKickPercent: 30,
  /**
   * Guardians IV: summons deal this much more, percent, and every mob one fells heals the hero, per mille of
   * his health, at most `guardHealCap` a second.
   */
  guardPercent: 30,
  guardHeal: 3,
  guardHealCap: 10,
};

/**
 * What the elite and the boss take of a spell hit, percent (docs/cards.md): `base` for every spell
 * (it was SPELL_CAST.bigPercent), raised by Demon-Quelling's `big` stat, the arms spells' at Arms IV,
 * never past `cap`. G2 (bosses) tunes these.
 */
export const BIG_SHARE = {
  base: 50,
  armsFull: 100,
  cap: 100,
};

function holds(p: Player, id: SpellId | PassiveId, tag: Tag): boolean {
  return TAGS[id].includes(tag) && (p.spells.some((sp) => sp.id === id) || p.passives.some((ps) => ps.id === id));
}

/** How many different spells and passives p holds that carry `tag`. */
export function tagCount(p: Player, tag: Tag): number {
  let n = 0;
  for (const sp of p.spells) if (TAGS[sp.id].includes(tag)) n++;
  for (const ps of p.passives) if (TAGS[ps.id].includes(tag)) n++;
  return n;
}

/** The tier a count lights: 0 below the first threshold, else 1 or 2. */
export function tierAt(count: number): number {
  let tier = 0;
  for (const t of SYNERGY.tiers) if (count >= t) tier++;
  return tier;
}

/** The tier p has lit for `tag`. */
export function tierOf(p: Player, tag: Tag): number {
  return tierAt(tagCount(p, tag));
}

/** True when p holds Tier `tier` (1 or 2) of `tag`. */
export function lit(p: Player, tag: Tag, tier: number): boolean {
  return tierOf(p, tag) >= tier;
}

/** The count of `tag` p would hold after taking spell or passive `id` (it counts once, at any level). */
export function countWith(p: Player, tag: Tag, id: SpellId | PassiveId): number {
  const n = tagCount(p, tag);
  return TAGS[id].includes(tag) && !holds(p, id, tag) ? n + 1 : n;
}

/** True when taking spell or passive `id` lights a tier of one of its tags for p (the card's chip glows; the bot wants it). */
export function lightsTier(p: Player, id: SpellId | PassiveId): boolean {
  return TAGS[id].some((tag) => tierAt(countWith(p, tag, id)) > tierAt(tagCount(p, tag)));
}

/** The spell a damage source index is (tally.ts SOURCES), or null for the relic, the kick and the rest. */
export function sourceSpell(src: number): SpellId | null {
  const id = SOURCES[src] as string | undefined;
  return id !== undefined && SPELL_IDS.includes(id as SpellId) ? (id as SpellId) : null;
}

/** True when the hits of source `src` come from a spell carrying `tag`. */
export function sourceTagged(src: number, tag: Tag): boolean {
  const id = sourceSpell(src);
  return id !== null && TAGS[id].includes(tag);
}

/** True when the hits of source `src` come from a summon (the lions, the wooden men). */
export function summonSource(src: number): boolean {
  const id = sourceSpell(src);
  return id !== null && SUMMON_SPELLS.includes(id);
}

/** The lit tags and their counts, most first then in TAG_IDS order, e.g. `fire4,thunder2` (run_end's `tags`). */
export function litTags(p: Player): string {
  const order = (a: { tag: Tag; n: number }, b: { tag: Tag; n: number }) => b.n - a.n || TAG_IDS.indexOf(a.tag) - TAG_IDS.indexOf(b.tag);
  const lit = TAG_IDS.map((tag) => ({ tag, n: tagCount(p, tag) })).filter((x) => tierAt(x.n) > 0);
  return lit.sort(order).map((x) => `${x.tag}${x.n}`).join(',');
}

/** Every passive id, so the pool's checks can tell a passive from a spell. */
export function isPassive(id: string): id is PassiveId {
  return PASSIVE_IDS.includes(id as PassiveId);
}
