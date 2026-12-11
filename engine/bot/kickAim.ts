import { KICK, kickReady, MONK_KICK } from '../kick';
import { dist2, toFp } from '../math/fixed';
import { atan2B, BRAD_FULL, BRAD_HALF } from '../math/trig';
import type { Player } from '../player';
import type { SimState } from '../state';
import { bossIndex, targetAt } from '../systems/combat';
import { kickable } from '../systems/kickHit';

// When the bot spends a full Holy Kick charge (kick.ts): `now` at once, `aim` (a player who
// lines it up) only when the kick pays: the kicker's with enough of the horde in a narrow cone
// behind the mob it would kick, the fat monk's with a crowd around him, the novice's like the
// kicker's (he flies at the mob he would kick) or to get out of a crowd when hurt. With a boss up
// the kicker kicks at once: his body flies at the boss (engine 64).

export type KickHabit = 'aim' | 'now' | 'never';

/** At least this many mobs within this half-angle of the kick's line, as far as a body flies. */
const CONE_MOBS = 4;
const CONE_HALF = BRAD_FULL / 36;
/** The fat monk bumps with at least this many mobs within his ring. */
const RING_MOBS = 6;
/** The novice flies out below this percent of his health with this many mobs this near. */
const ESCAPE_HP = 35;
const ESCAPE_MOBS = 4;
const ESCAPE_NEAR = toFp(250);

export function wantsKick(s: SimState, p: Player, habit: KickHabit): boolean {
  if (habit === 'never' || !kickReady(p) || p.dash) return false;
  if (p.monk === 'fat') return near(s, p, MONK_KICK.ringReach) >= (habit === 'now' ? 1 : RING_MOBS);
  if (p.monk === 'novice' && (habit === 'now' || escaping(s, p))) return true;
  const i = kickable(s, p);
  if (i < 0) return false;
  // with a boss up the kicker's body flies at the boss, wherever he stands
  if (habit === 'now' || (p.monk === 'kicker' && targetAt(s, bossIndex(s)))) return true;
  const t = s.mobs[i];
  const dir = atan2B(t.y - p.y, t.x - p.x);
  const r2 = KICK.range * KICK.range;
  let n = 0;
  for (let j = 0; j < s.mobs.length; j++) {
    const m = j === i ? null : targetAt(s, j);
    if (!m || dist2(m.x - t.x, m.y - t.y) > r2) continue;
    const off = ((atan2B(m.y - t.y, m.x - t.x) - dir + BRAD_HALF) & (BRAD_FULL - 1)) - BRAD_HALF;
    if (Math.abs(off) <= CONE_HALF && ++n >= CONE_MOBS) return true;
  }
  return false;
}

/** The way the bot's novice flies when he kicks: away (his heading) when escaping, else at the mob he would kick; null for his heading. */
export function dashAim(s: SimState, p: Player): number | null {
  if (p.monk !== 'novice' || escaping(s, p)) return null;
  const i = kickable(s, p);
  return i < 0 ? null : atan2B(s.mobs[i].y - p.y, s.mobs[i].x - p.x) & (BRAD_FULL - 1);
}

/** Whether the hurt novice is caught in a crowd. */
function escaping(s: SimState, p: Player): boolean {
  return p.hp * 100 < p.maxHp * ESCAPE_HP && near(s, p, ESCAPE_NEAR) >= ESCAPE_MOBS;
}

/** Mobs within r of p. */
function near(s: SimState, p: Player, r: number): number {
  const r2 = r * r;
  let n = 0;
  for (let j = 0; j < s.mobs.length; j++) {
    const m = targetAt(s, j);
    if (m && dist2(m.x - p.x, m.y - p.y) <= r2) n++;
  }
  return n;
}
