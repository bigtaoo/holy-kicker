import { daysBetween } from '@hk/protocol';
import { BALANCE } from './balance';
import { dayKey } from './daily';
import { rollItems } from './gear';
import type { Haul } from './haul';
import { bestChapter } from './progress';
import type { SaveData } from './save';
import { unlockedRelics } from './unlocks';
import { nextGift } from './welcome';

// The return gift (docs/live-ops.md "Return gift"; the monk's "Welcome back"): a player who stays
// away `awayDays` local days or more, past the first run and every welcome gift, gets a short
// ladder of gifts, one on each local day they open the lobby (missed days cost nothing, as the
// welcome gifts), the bigger ladder after `longDays` away. Another return starts no sooner than
// `cooldownDays` after the last began. The first day back shows no interstitials. The days are
// local (daily.ts dayKey), as the welcome gifts', not the events' UTC days.
// Pure: functions take what they need and the local day, and return new values.

export interface BackGift {
  copper?: number;
  jade?: number;
  /** Gear items, rolled one chapter past the highest cleared, as the shop's jade chest. */
  drops?: number;
}

/** The current or last return. */
export interface Back {
  /** The local day (yyyymmdd) it began; 0 never. */
  day: number;
  /** 0 the short ladder, 1 the long one. */
  tier: number;
  /** Gifts given of it. */
  given: number;
  /** The local day of the last one. */
  giftDay: number;
}

export interface BackBalance {
  /** Local days away that start a return. */
  awayDays: number;
  /** Local days away that start the long ladder. */
  longDays: number;
  /** Days from one return's start before another may start. */
  cooldownDays: number;
  /** The first day back shows no interstitials. */
  noInterstitialDay: boolean;
  short: BackGift[];
  long: BackGift[];
  /** The iOS reminder rings after this many days away (reminders.ts). */
  remindDay: number;
}

const B = BALANCE.back;

export function newBack(): Back {
  return { day: 0, tier: 0, given: 0, giftDay: 0 };
}

/** The gifts of `b`'s ladder. */
export const backLadder = (b: Back): readonly BackGift[] => (b.tier === 1 ? B.long : B.short);

/**
 * The return that opening the lobby on local day `today` starts, after it was last open on
 * `lastDay` (0 unknown: a save from before returns were kept starts none); null for none.
 * `ready`: the first run is done and the welcome gifts are all claimed.
 */
export function startBack(back: Back, lastDay: number, today: number, ready: boolean): Back | null {
  if (!ready || lastDay === 0 || today <= lastDay) return null;
  const away = daysBetween(lastDay, today);
  if (away < B.awayDays) return null;
  if (back.day !== 0 && daysBetween(back.day, today) < B.cooldownDays) return null;
  return { day: today, tier: away >= B.longDays ? 1 : 0, given: 0, giftDay: 0 };
}

/**
 * The save after the lobby opened at `now`: a return started if the player was away long enough
 * (startBack), and the day kept as the last one seen. The same save when nothing changed.
 */
export function visit(save: SaveData, now: number): SaveData {
  const today = dayKey(now);
  if (save.lastDay === today) return save;
  const back = startBack(save.back, save.lastDay, today, save.firstRunDone && nextGift(save) === null);
  return { ...save, lastDay: Math.max(save.lastDay, today), ...(back ? { back } : {}) };
}

/** The gift waiting on local day `today`, its place in the ladder and how many it has; null for none. */
export function backWaiting(back: Back, today: number): { gift: BackGift; n: number; of: number } | null {
  const list = backLadder(back);
  if (back.day === 0 || back.given >= list.length || back.giftDay === today) return null;
  return { gift: list[back.given], n: back.given, of: list.length };
}

/** Pays the gift waiting on `today` as a haul, with `back` marked; null when none waits. */
export function claimBack(save: SaveData, back: Back, today: number, rand: () => number = Math.random): { back: Back; haul: Haul } | null {
  const w = backWaiting(back, today);
  if (!w) return null;
  const chapter = Math.min(BALANCE.chapters, bestChapter(save) + 1);
  const haul: Haul = {
    copper: w.gift.copper ?? 0,
    jade: w.gift.jade ?? 0,
    drops: w.gift.drops ? rollItems(chapter, w.gift.drops, unlockedRelics(save), rand) : [],
  };
  return { back: { ...back, given: back.given + 1, giftDay: today }, haul };
}

/** No interstitials today: the first day of a return. */
export function backQuiet(back: Back, today: number): boolean {
  return B.noInterstitialDay && back.day !== 0 && back.day === today;
}

/** A gift of the return waits on a later day: the ladder is not done. */
export function backMore(back: Back): boolean {
  return back.day !== 0 && back.given < backLadder(back).length;
}

const count = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** A valid Back from whatever a save held. */
export function parseBack(v: unknown): Back {
  if (v === null || typeof v !== 'object') return newBack();
  const r = v as Record<string, unknown>;
  const tier = count(r.tier, 1);
  return { day: count(r.day, 21001231), tier, given: count(r.given, (tier === 1 ? B.long : B.short).length),
    giftDay: count(r.giftDay, 21001231) };
}

/** Two saves' returns merged (saveMerge.ts): the later begun; the same one keeps the more gifts given. */
export function mergeBack(lead: Back, other: Back): Back {
  if (lead.day !== other.day) return other.day > lead.day ? other : lead;
  return other.given > lead.given ? other : lead;
}
