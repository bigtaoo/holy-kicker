import { MONK_IDS, type MonkId, type PassiveId } from './content';
import { ticks, toFp } from './math/fixed';

// The monk cards (engine 68, docs/monk-personality.md): one passive per monk that only he is dealt,
// each feeding the way his own Holy Kick fills. Their per-level numbers are in content.ts PASSIVES;
// what they do is read where it applies (combat.ts for One-Inch Strike and Swift Wind,
// systems/stomp.ts for the Heavy Stomp).

/** Each monk's own card. */
export const MONK_CARD: Readonly<Record<MonkId, PassiveId>> = { kicker: 'inch', fat: 'stomp', novice: 'wind' };

/** The monk card `id` is, or null for a card every monk is dealt. */
export function cardMonk(id: string): MonkId | null {
  for (const m of MONK_IDS) if (MONK_CARD[m] === id) return m;
  return null;
}

/** How many of the passive slots (content.ts MAX_PASSIVES) `passives` fill: his own card takes none. */
export function passiveSlots(passives: readonly { id: PassiveId }[]): number {
  let n = 0;
  for (const ps of passives) if (cardMonk(ps.id) === null) n++;
  return n;
}

/** Whether monk `monk` is dealt card `id`: every card but another monk's own. */
export function dealtTo(id: string, monk: MonkId): boolean {
  const m = cardMonk(id);
  return m === null || m === monk;
}

/** The fat monk's Heavy Stomp: how often he stamps, how far it reaches, how far it shoves. */
export const STOMP = {
  every: ticks(1.5),
  radius: toFp(260),
  push: toFp(120),
};
