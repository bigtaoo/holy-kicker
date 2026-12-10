import type { RedeemAnswer } from '@hk/protocol';
import { BALANCE } from './balance';
import { rollItems } from './gear';
import type { Haul } from './haul';
import { bestChapter } from './progress';
import type { SaveData } from './save';
import { unlockedRelics } from './unlocks';

// Gift codes on the client (docs/live-ops.md "Live ops"): the server says what a code pays
// (net/backend.ts redeem). The server's count is the one that matters: an answer `again` (this
// install had the code already) never pays, whatever the save remembers, since the save keeps
// only the newest ids; unless it is `recent` (claimed minutes ago: a retry after a lost reply),
// which pays a save that lacks the id. The save's ids are a second guard (two devices merged, a
// fresh answer for an id paid already, a recent retry of a reply that did arrive). Rewards are capped again
// here by balance.json `codes.max`, as the server caps them, so a wrong answer cannot pay more.

/** The most redeemed ids a save keeps, newest last (balance.json `codes.kept`). */
export const CODES_KEPT = BALANCE.codes.kept;

/** Whether `id` reads as a code id (8 hex digits). */
export function isCodeId(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-f]{8}$/.test(id);
}

/** The ids paid, newest last, without the oldest past CODES_KEPT. */
export function keepCodes(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) if (isCodeId(id) && !out.includes(id)) out.push(id);
  return out.slice(-CODES_KEPT);
}

/**
 * What an answer pays this save, with the ids it keeps after; null when the server says `again` (not
 * `recent`) or `paid` has it already.
 */
export function payCode(save: SaveData, paid: readonly string[], a: RedeemAnswer, rand: () => number = Math.random): { codes: string[];
  haul: Haul } | null {
  if ((a.again && !a.recent) || !isCodeId(a.id) || paid.includes(a.id)) return null;
  const max = BALANCE.codes.max;
  const n = (v: number | undefined, cap: number): number => Math.max(0, Math.min(cap, Math.floor(v ?? 0)));
  const drops = n(a.reward.drops, max.drops);
  const chapter = Math.min(BALANCE.chapters, bestChapter(save) + 1);
  const haul: Haul = {
    copper: n(a.reward.copper, max.copper),
    jade: n(a.reward.jade, max.jade),
    drops: drops ? rollItems(chapter, drops, unlockedRelics(save), rand) : [],
  };
  return { codes: keepCodes([...paid, a.id]), haul };
}
