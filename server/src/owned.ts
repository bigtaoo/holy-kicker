import { INSCRIPTION_IDS, MONK_IDS, RELIC_IDS, SUTRA_IDS, type InscriptionId, type MonkId, type RelicId, type SpellId,
  type SutraId } from '@hk/engine';
import balance from '../../client/src/meta/balance.json';
import { mergeCodex } from '../../client/src/meta/codex';
import { emptyInventory, gearStats, ITEM_IDS, type Inventory } from '../../client/src/meta/gear';
import { inscriptionOpen, SOCKET_SLOTS, socketOpen } from '../../client/src/meta/inscriptions';
import { formOpen, parseMastery } from '../../client/src/meta/mastery';
import { ownsMonk } from '../../client/src/meta/monks';
import { lessonOf, openTechniques } from '../../client/src/meta/techniques';
import { trainingStats } from '../../client/src/meta/training';
import { blessingBonus, earnedSutras, unlockedRelics } from '../../client/src/meta/unlocks';
import { CHALLENGE_CAPS, chapterCaps, type StatCaps } from './statCaps';

// Whether a ranked run's loadout is one its player owns (docs/platforms.md "Leaderboard loadouts"): the
// relic, monk, sutras, technique, relic form and inscriptions its replay's config names, and stats
// no higher than the save's gear, training and star blessings give (with the most grit and, on
// chapter 1 in normal mode, the new player's head start, which the save after the run may no longer
// show). The save is the player's cloud save, read the moment the run is sent (the client syncs
// it first); every predicate is the client's own (client/src/meta), so the two cannot drift.
// The cloud save is written by the client too: this raises the bar for a forged run (the save
// must claim the loadout as well), it does not prove one. A run whose save cannot be read is
// flagged instead when its stats come near what any save can reach (nearCap).

/** The save's version whose fields this reads; an older one reads as unknown (the client upgrades it at its next sync). */
export const OWNED_SAVE_VERSION = 10;

/** A stat at this share of its cap or above marks a run the server could not check against a save. */
export const NEAR_CAP = 0.9;

/** The parts of a save the loadout rules read. */
export interface Holdings {
  cleared: number;
  best: number[];
  stars: number[];
  runs: number;
  codex: ReturnType<typeof mergeCodex>;
  lesson: SpellId | null;
  gear: Inventory;
  sutras: number;
  trained: number;
  monks: number;
  mastery: ReturnType<typeof parseMastery>;
}

const MAX = Number.MAX_SAFE_INTEGER;

function int(v: unknown, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
}

const ints = (v: unknown, max: number): number[] => (Array.isArray(v) ? v.slice(0, 64).map((n) => int(n, max)) : []);

function inventory(v: unknown): Inventory {
  const out = emptyInventory();
  if (v === null || typeof v !== 'object') return out;
  const raw = v as Record<string, unknown>;
  for (const id of ITEM_IDS) {
    const counts = raw[id];
    if (Array.isArray(counts)) out[id] = out[id].map((_, t) => int(counts[t], MAX));
  }
  return out;
}

/** A cloud save's text as Holdings, or null when it is none, not this version's, or not a save at all. */
export function holdingsOf(text: string | null): Holdings | null {
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.version !== 'number' || s.version < OWNED_SAVE_VERSION) return null;
  return {
    cleared: int(s.cleared, balance.chapters),
    best: ints(s.best, balance.waves),
    stars: ints(s.stars, 3),
    runs: int(s.runs, MAX),
    codex: Array.isArray(s.codex) ? mergeCodex(s.codex) : [],
    lesson: lessonOf(s.lesson),
    gear: inventory(s.gear),
    sutras: int(s.sutras, 2 ** SUTRA_IDS.length - 1),
    trained: int(s.trained, balance.training.nodes),
    // the first monk is everyone's
    monks: int(s.monks, 2 ** MONK_IDS.length - 1) | 1,
    mastery: parseMastery(s.mastery),
  };
}

/** What kind of ranked run a config belongs to: its own chapter and mode, or a challenge, arena or endless run (no grit, no head start). */
export type RunKind = { chapter: number; hard: boolean } | 'challenge';

/**
 * The most each stat may carry for `h`: its gear (with the run's relic), training and blessings, plus a
 * chapter run's grit and head start.
 */
function ownedCaps(h: Holdings, relic: RelicId, kind: RunKind): StatCaps {
  const out: Record<string, number> = {};
  const parts = [gearStats({ relic, gear: h.gear }), trainingStats(h), blessingBonus(h)];
  for (const part of parts) for (const [stat, n] of Object.entries(part)) out[stat] = (out[stat] ?? 0) + n;
  if (kind !== 'challenge') {
    // a chapter run's extra: the most grit any save has, and the head start where it applies (statCaps.ts)
    const extra = chapterCaps(kind.chapter, kind.hard);
    for (const [stat, n] of Object.entries(extra)) out[stat] = (out[stat] ?? 0) + n - (CHALLENGE_CAPS[stat] ?? 0);
  }
  return out;
}

const listed = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * Why the run configured by `c` (a replay config resim.ts has already found well-formed) is not one
 * `h` owns, or null when it is.
 */
export function unowned(h: Holdings, c: Record<string, unknown>, kind: RunKind): string | null {
  const relic = c.relic as RelicId, monk = c.monk as MonkId;
  if (!RELIC_IDS.includes(relic) || !unlockedRelics(h).includes(relic)) return 'relic';
  if (!MONK_IDS.includes(monk) || !ownsMonk(h, monk)) return 'monk';
  const earned = earnedSutras(h);
  if (!listed(c.sutras).every((s) => earned.includes(s as SutraId))) return 'sutras';
  if (c.technique !== undefined && !openTechniques(h).includes(c.technique as SpellId)) return 'technique';
  if ((c.form === 1 || c.form === 2) && !formOpen(h, relic, c.form)) return 'form';
  const ins = listed(c.inscriptions);
  const sockets = SOCKET_SLOTS.filter((_, i) => socketOpen(h, i)).length;
  if (ins.length > sockets || !ins.every((id) => INSCRIPTION_IDS.includes(id as InscriptionId) && inscriptionOpen(h, id as InscriptionId)))
    return 'inscriptions';
  const caps = ownedCaps(h, relic, kind);
  const bonus = c.bonus !== null && typeof c.bonus === 'object' ? (c.bonus as Record<string, unknown>) : {};
  for (const [stat, n] of Object.entries(bonus)) if (typeof n !== 'number' || n > (caps[stat] ?? 0)) return 'stats';
  return null;
}

/** Whether a stat of the config's bonus comes to NEAR_CAP of what any save can reach for a run of `kind`. */
export function nearCap(c: Record<string, unknown>, kind: RunKind): boolean {
  const caps = kind === 'challenge' ? CHALLENGE_CAPS : chapterCaps(kind.chapter, kind.hard);
  const bonus = c.bonus !== null && typeof c.bonus === 'object' ? (c.bonus as Record<string, unknown>) : {};
  return Object.entries(bonus).some(([stat, n]) => typeof n === 'number' && (caps[stat] ?? 0) > 0 && n >= NEAR_CAP * caps[stat]);
}
