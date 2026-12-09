import type { PassiveId, SpellId, SpellLevel } from './content';
import { ticks, toFp } from './math/fixed';
import type { Player } from './player';

// Inscriptions (docs/mastery.md Part 3): seals the player sets in their gear before a run, each
// changing how one spell or passive works once the run takes it. RunConfig.inscriptions names
// them; the build marks the slot it opens with `ins` (systems/build.ts pickCard), so a run without
// any keeps its state, and its hash, as it was. A marked spell casts from its row changed here
// (slotStats); the rest of the changes are read where the spell acts.

export type InscriptionId = 'cymbal' | 'incense' | 'bolt' | 'karma' | 'bell' | 'palm' | 'talisman' | 'knives' | 'bomb' | 'wrath';

/** Every inscription, in the order the chapters open them (two each, chapters 1 to 5). */
export const INSCRIPTION_IDS: readonly InscriptionId[] = ['cymbal', 'incense', 'bolt', 'karma', 'bell', 'palm', 'talisman', 'knives',
  'bomb', 'wrath'];

/** A run takes at most this many: one per socket of the five gear slots besides the relic. */
export const MAX_INSCRIPTIONS = 5;

/** The passives an inscription can mark; the others mark the spell of their name. */
const PASSIVE_INSCRIPTIONS: readonly InscriptionId[] = ['karma', 'wrath'];

/** What each inscription changes (each about one level of its spell). */
export const INSCRIPTION = {
  /** Cymbals: each ricochets once more. */
  cymbalBounces: 1,
  /** Incense Ring: its ring is this much wider (percent of its radius). */
  incenseRadiusPercent: 115,
  /** Vajra Bolt: jumps to this many more targets. */
  boltJumps: 1,
  /** Karma: every level-up pulls the resting gems within this reach. */
  karmaPull: toFp(600),
  /** Golden Bell: recharges in this share of its time (percent). */
  bellCooldownPercent: 85,
  /** Buddha Palm: every palm slams again this long after it lands, with this share of its damage. */
  palmEcho: ticks(0.5),
  palmEchoPercent: 30,
  /** Talisman: this many more per cast. */
  talismans: 1,
  /** Blade Circle: this many more blades. */
  knives: 1,
  /** Thunder Fire: the big blast leaves fire on its ground this long, burning with this share of its damage each field tick. */
  bombFire: ticks(1),
  bombFirePercent: 20,
  /** Wrath: a crit pushes the mob it does not fell this far away from the hero. */
  wrathPush: toFp(10),
};

/** The inscription that marks spell or passive `id`, if there is one. */
export function inscriptionOf(id: SpellId | PassiveId): InscriptionId | null {
  return (INSCRIPTION_IDS as readonly string[]).includes(id) ? (id as InscriptionId) : null;
}

/** Whether inscription `id` names a passive (Karma, Wrath) rather than a spell. */
export function marksPassive(id: InscriptionId): boolean {
  return PASSIVE_INSCRIPTIONS.includes(id);
}

/** Whether p's build holds the spell or passive `id` with its inscription. */
export function inscribed(p: Player, id: InscriptionId): boolean {
  if (marksPassive(id)) {
    for (const ps of p.passives) if (ps.id === id) return ps.ins === true;
    return false;
  }
  for (const sp of p.spells) if (sp.id === id) return sp.ins === true;
  return false;
}

/** Spell `id`'s row as its inscription changes it. */
export function inscribedRow(id: SpellId, l: SpellLevel): SpellLevel {
  if (id === 'bolt') return { ...l, count: l.count + INSCRIPTION.boltJumps };
  if (id === 'incense') return { ...l, radius: Math.trunc((l.radius * INSCRIPTION.incenseRadiusPercent) / 100) };
  if (id === 'talisman') return { ...l, count: l.count + INSCRIPTION.talismans };
  if (id === 'knives') return { ...l, count: l.count + INSCRIPTION.knives };
  if (id === 'bell') return { ...l, cooldown: Math.max(1, Math.trunc((l.cooldown * INSCRIPTION.bellCooldownPercent) / 100)) };
  return l;
}

/** The config's inscriptions, or null when they are not a valid set (known, unique, at most MAX_INSCRIPTIONS). */
export function validInscriptions(list: unknown): InscriptionId[] | null {
  if (!Array.isArray(list) || list.length > MAX_INSCRIPTIONS) return null;
  const out: InscriptionId[] = [];
  for (const v of list) {
    if (typeof v !== 'string' || !(INSCRIPTION_IDS as readonly string[]).includes(v) || out.includes(v as InscriptionId)) return null;
    out.push(v as InscriptionId);
  }
  return out;
}
