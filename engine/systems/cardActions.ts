import type { CardRules, RunConfig } from '../config';
import { curseHeal } from './curses';
import { fixedHand, type Card } from '../content';
import type { SimEvent } from '../events';
import type { Player, SimState } from '../state';
import { dealPool, deal, handDone } from './build';

// What a level-up hand allows besides a pick (docs/content.md "Card actions"): a reroll deals
// the hand again, a ban takes one spell or passive card out of the run and deals another in its
// place, a skip passes on the hand for a little health. Each is counted per run against
// RunConfig.cards (balance.json "cards"); once the free rerolls are spent a rewarded ad buys a
// few more. A first run, a first run's hand-picked card and a shrine allow none of them.

const NONE: CardRules = { rerolls: 0, adRerolls: 0, bans: 0, skips: 0, skipHeal: 0 };

/** What config `c` allows per run: none on a first run or a config without `cards`. */
export function cardRules(c: RunConfig): CardRules {
  return c.cards && !c.firstRun ? c.cards : NONE;
}

/** True while `p` has a level-up hand open that card actions apply to (not a shrine's). */
export function actionable(p: Player): boolean {
  return p.offer.length > 0 && !p.hand && !fixedHand(p.offer[0].kind);
}

/** Free rerolls left, ad rerolls left, bans left and skips left for `p`. */
export function actionsLeft(s: SimState, p: Player): { rerolls: number; adRerolls: number; bans: number; skips: number } {
  const r = cardRules(s.config);
  return {
    rerolls: Math.max(0, r.rerolls - p.rerolls),
    adRerolls: Math.max(0, r.adRerolls - p.adRerolls),
    bans: Math.max(0, r.bans - p.bans),
    skips: Math.max(0, r.skips - p.skips),
  };
}

/** A card the player may ban: a spell or a passive, not the relic, an evolution or a shrine. */
export function bannable(c: Card | undefined): boolean {
  return !!c && (c.kind === 'spell' || c.kind === 'passive');
}

/** Deals the open hand again; `ad` spends an ad reroll, which only counts once the free ones are gone. */
export function reroll(s: SimState, events: SimEvent[], p: Player, ad: boolean): void {
  if (!actionable(p)) return;
  const left = actionsLeft(s, p);
  if (ad ? left.rerolls > 0 || left.adRerolls === 0 : left.rerolls === 0) return;
  if (ad) p.adRerolls++;
  else p.rerolls++;
  p.offer = deal(s, p);
  events.push({ type: 'cards', owner: p.owner, action: 'reroll', ...(ad ? { ad: true } : {}) });
}

/**
 * Bans card `index` of the open hand for the run and puts another from the pool in its place
 * (none left: the hand is one card shorter, and an emptied hand counts as passed).
 */
export function ban(s: SimState, events: SimEvent[], p: Player, index: number): void {
  const card = p.offer[index];
  if (!actionable(p) || !bannable(card) || actionsLeft(s, p).bans === 0) return;
  p.bans++;
  p.banned.push(card.id);
  const pool = dealPool(s, p).filter((c) => !p.offer.some((o) => o.kind === c.kind && o.id === c.id));
  // a new hand, not the old one changed in place: the view re-shows a hand when it is another array
  if (pool.length > 0) {
    const next = pool[s.cards.int(pool.length)];
    p.offer = p.offer.map((c, i) => (i === index ? next : c));
  } else p.offer = p.offer.filter((_, i) => i !== index);
  events.push({ type: 'cards', owner: p.owner, action: 'ban', id: card.id });
  if (p.offer.length === 0) handDone(s, events, p);
}

/** Passes on the open hand: heals RunConfig.cards.skipHeal percent of max health. */
export function skip(s: SimState, events: SimEvent[], p: Player): void {
  if (!actionable(p) || actionsLeft(s, p).skips === 0) return;
  p.skips++;
  p.offer = [];
  p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.trunc((p.maxHp * cardRules(s.config).skipHeal) / 100)));
  events.push({ type: 'cards', owner: p.owner, action: 'skip' });
  handDone(s, events, p);
}
