import type { Card } from '../content';
import { VARIETY } from '../variety';
import { dist2, toFp } from '../math/fixed';
import type { Player, SimState } from '../state';
import { bossUp } from '../systems/waves';

// How the bot meets run variety's sites (systems/variety.ts): when calm it walks to a site near and
// stands in its ring (the bell not while a boss stands); at a merchant it buys tea when hurt, else
// the kick wine; it gives blood only when well; at a stele a skilled bot takes the least feared curse
// while healthy and the chapter is young, a casual one walks on. No chance in it.

/** A site this near pulls a calm bot in. */
const SITE_REACH = toFp(1000);
/** How far inside the ring it stands. */
const MARGIN = toFp(60);
/** The curses a skilled bot dares, the least feared first. */
const DARED = ['marked', 'restless', 'swarm'] as const;

/** Where a calm bot goes for a site near (its own step there, [0, 0] once inside), or null. */
export function siteGoal(s: SimState, p: Player): [number, number] | null {
  const site = s.variety?.site;
  if (!site || (site.kind === 'bell' && bossUp(s))) return null;
  const d2 = dist2(site.x - p.x, site.y - p.y);
  if (d2 > SITE_REACH * SITE_REACH) return null;
  const inside = VARIETY.site.radius - MARGIN;
  return d2 <= inside * inside ? [0, 0] : [site.x - p.x, site.y - p.y];
}

/** How much the bot wants a site's card (the walk-on card is 0). */
export function siteScore(p: Player, c: Card): number {
  const hurt = p.hp * 100 < p.maxHp * 60;
  const well = p.hp * 100 > p.maxHp * 70;
  if (c.kind === 'curse') return -10;
  if (c.id === 'tea') return hurt ? 100 : -10;
  if (c.id === 'wine') return 20;
  if (c.id === 'reroll') return 10;
  if (c.id === 'blood') return well ? 50 : -10;
  return 0;
}

/** The card a bot of skill `skilled` takes from a site's hand. */
export function siteChoice(s: SimState, p: Player, skilled: boolean): number {
  if (skilled && p.hp * 100 > p.maxHp * 70 && s.wave <= VARIETY.steleWaves[VARIETY.steleWaves.length - 1]) {
    for (const id of DARED) {
      const i = p.offer.findIndex((c) => c.kind === 'curse' && c.id === id);
      if (i >= 0) return i;
    }
  }
  let best = 0;
  p.offer.forEach((c, i) => {
    if (siteScore(p, c) > siteScore(p, p.offer[best])) best = i;
  });
  return best;
}
