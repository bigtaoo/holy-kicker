import type { MonkId } from '@hk/engine';
import { MONK_IDS } from '@hk/engine/content';
import { BALANCE } from './balance';
import { seasonOf } from './season';
import { ownsMonk } from './monks';
import type { SaveData } from './save';

// Robe dyes (docs/economy.md "Economy", "Robe dyes"): a look only, never a stat, bought per monk
// in the dye shop once chapter BALANCE.dyes.opens is cleared. The cloth dyes cost copper, the
// mineral and gold ones jade; a gold dye with a `season` goes on sale in that season (one new a
// season), and a season dye is the season trial's prize (trial.ts) that comes to the shop
// `returnAfter` seasons later. An event dye is never on sale: a limited-time event pays it (the
// Lantern Fair's last step, events.ts); nor is an offering dye, which a milestone lamp gives (lamps.ts). The
// list only ever grows at its end: a save keeps its bits by index. Nothing here reaches the engine, a replay
// or a board. Pure: (save, now) in, save out.

type DyeTier = 'cloth' | 'mineral' | 'gold' | 'season' | 'event' | 'offering';
/** The tiers never on sale. */
type Given = 'event' | 'offering';
const given = (tier: DyeTier): tier is Given => tier === 'event' || tier === 'offering';

export interface DyeEntry {
  id: string;
  tier: DyeTier;
  /** A gold dye: the season it goes on sale. A season dye: the season whose trial gives it. */
  season?: number;
}

export interface DyeBalance {
  /** The chapter whose clear opens the dye shop. */
  opens: number;
  /** One dye for one monk, in copper or jade, by tier (none for the event and offering tiers, never sold). */
  prices: Record<Exclude<DyeTier, Given>, { copper?: number; jade?: number }>;
  /** Seasons after its own that a season dye goes on sale. */
  returnAfter: number;
  list: DyeEntry[];
}

/** Bits per word of `owned`: 30 keeps every word a small positive integer, as the achievements. */
const WORD = 30;

export interface Dyes {
  /** Per monk (MONK_IDS order), the dyes owned: bit d % 30 of word d / 30 for BALANCE.dyes.list[d]. */
  owned: number[][];
  /** Per monk, the dye worn: 0 for his own colours, else the list index + 1. */
  worn: number[];
  /** When the worn dyes last changed (ms since 1970, 0 for never): two saves merged keep the later. */
  at: number;
}

const D = BALANCE.dyes;

export function newDyes(): Dyes {
  return { owned: MONK_IDS.map(() => []), worn: MONK_IDS.map(() => 0), at: 0 };
}

function has(words: readonly number[], d: number): boolean {
  return ((words[Math.floor(d / WORD)] ?? 0) & (1 << d % WORD)) !== 0;
}

function withBit(words: readonly number[], d: number): number[] {
  const out = [...words];
  const w = Math.floor(d / WORD);
  while (out.length <= w) out.push(0);
  out[w] |= 1 << d % WORD;
  return out;
}

/** Owned words as stored: dyes this build does not know are cut off, empty words at the end dropped. */
function wordsOf(v: unknown): number[] {
  const raw: unknown[] = Array.isArray(v) ? v : [];
  const out: number[] = [];
  for (let w = 0; w * WORD < D.list.length; w++) {
    const width = Math.min(WORD, D.list.length - w * WORD);
    const x = raw[w];
    out.push(typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x % 2 ** width : 0);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

/** The dyes as stored; a worn dye that is not owned (or unknown) reads as the monk's own colours. */
export function parseDyes(v: unknown): Dyes {
  const raw = (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const owned = MONK_IDS.map((_, m) => wordsOf(Array.isArray(raw.owned) ? raw.owned[m] : null));
  const worn = MONK_IDS.map((_, m) => {
    const x: unknown = Array.isArray(raw.worn) ? raw.worn[m] : 0;
    return typeof x === 'number' && Number.isInteger(x) && x > 0 && x <= D.list.length && has(owned[m], x - 1) ? x : 0;
  });
  const at = typeof raw.at === 'number' && Number.isSafeInteger(raw.at) && raw.at > 0 ? raw.at : 0;
  return { owned, worn, at };
}

/** Two saves' dyes: every dye either owns, the worn ones from the later change (a tie keeps `lead`'s). */
export function mergeDyes(lead: Dyes, trail: Dyes): Dyes {
  const owned = lead.owned.map((a, m) => {
    const b = trail.owned[m] ?? [];
    return (a.length >= b.length ? a : b).map((_, w) => (a[w] ?? 0) | (b[w] ?? 0));
  });
  const later = trail.at > lead.at ? trail : lead;
  return { owned, worn: [...later.worn], at: later.at };
}

const monkIndex = (monk: MonkId) => MONK_IDS.indexOf(monk);

export function dyeIndex(id: string): number {
  return D.list.findIndex((e) => e.id === id);
}

export function ownsDye(save: SaveData, monk: MonkId, d: number): boolean {
  return has(save.dyes.owned[monkIndex(monk)] ?? [], d);
}

/** The dye `monk` wears, null for his own colours. */
export function wornDye(save: SaveData, monk: MonkId): DyeEntry | null {
  const w = save.dyes.worn[monkIndex(monk)] ?? 0;
  return w > 0 ? D.list[w - 1] : null;
}

export function dyeShopOpen(save: SaveData): boolean {
  return save.cleared >= D.opens;
}

export function dyePrice(d: number): { copper?: number; jade?: number } {
  const tier = D.list[d].tier;
  return given(tier) ? {} : D.prices[tier];
}

/** Whether dye `d` is on sale in the season `now` falls in. */
export function onSale(d: number, now: number): boolean {
  const e = D.list[d];
  if (given(e.tier)) return false;
  const season = seasonOf(now);
  if (e.tier === 'season') return season >= (e.season ?? 0) + D.returnAfter;
  return season >= (e.season ?? 0);
}

/** The shop's dyes for `monk` in list order: those on sale and those already owned (a season dye won before it returns). */
export function shopDyes(save: SaveData, now: number, monk: MonkId): number[] {
  return D.list.map((_, d) => d).filter((d) => onSale(d, now) || ownsDye(save, monk, d));
}

/** Why dye `d` cannot be bought for `monk` now, null when it can. */
export function dyeBlock(save: SaveData, now: number, monk: MonkId, d: number): 'closed' | 'owned' | 'jade' | 'copper' | null {
  if (!dyeShopOpen(save) || !ownsMonk(save, monk) || !onSale(d, now)) return 'closed';
  if (ownsDye(save, monk, d)) return 'owned';
  const price = dyePrice(d);
  if (price.jade !== undefined && save.jade < price.jade) return 'jade';
  if (price.copper !== undefined && save.copper < price.copper) return 'copper';
  return null;
}

/** Gives `monk` dye `d` (bought or won), without paying; the save as it was when he owns it already. */
export function grantDye(save: SaveData, monk: MonkId, d: number): SaveData {
  const m = monkIndex(monk);
  if (has(save.dyes.owned[m] ?? [], d)) return save;
  const owned = save.dyes.owned.map((words, i) => (i === m ? withBit(words, d) : words));
  return { ...save, dyes: { ...save.dyes, owned } };
}

/** Buys dye `d` for `monk` and puts it on; null when dyeBlock says no. */
export function buyDye(save: SaveData, now: number, monk: MonkId, d: number): SaveData | null {
  if (dyeBlock(save, now, monk, d)) return null;
  const price = dyePrice(d);
  const paid = { ...save, jade: save.jade - (price.jade ?? 0), copper: save.copper - (price.copper ?? 0) };
  return wearDye(grantDye(paid, monk, d), now, monk, d + 1);
}

/** Puts on `worn` (0 for the monk's own colours, else a dye index + 1) when owned; the save as it was otherwise. */
export function wearDye(save: SaveData, now: number, monk: MonkId, worn: number): SaveData {
  const m = monkIndex(monk);
  if (worn !== 0 && !has(save.dyes.owned[m] ?? [], worn - 1)) return save;
  if (save.dyes.worn[m] === worn) return save;
  const list = save.dyes.worn.map((w, i) => (i === m ? worn : w));
  return { ...save, dyes: { ...save.dyes, worn: list, at: Math.max(now, save.dyes.at + 1) } };
}

/** A dye on sale for an owned monk that the wallet would buy: the lobby marks the dye button. */
export function dyeAffordable(save: SaveData, now: number): boolean {
  if (!dyeShopOpen(save)) return false;
  return MONK_IDS.some((monk) => D.list.some((_, d) => dyeBlock(save, now, monk, d) === null));
}

/** The season dye `season`'s trial gives, -1 when the list has none for it. */
export function seasonDye(season: number): number {
  return D.list.findIndex((e) => e.tier === 'season' && e.season === season);
}
