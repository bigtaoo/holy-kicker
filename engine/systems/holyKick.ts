import { walledRun, wallLimit, within } from '../walls';
import { endlessGuard } from '../endless';
import type { SimEvent } from '../events';
import { KICK, kickReady, MONK_KICK, type Flyer } from '../kick';
import { dist, dist2 } from '../math/fixed';
import { atan2B, cosB, normBrad, sinB, TRIG_ONE } from '../math/trig';
import type { Player } from '../player';
import { inStone } from '../obstacles';
import { playerOf, type SimState } from '../state';
import { choosing } from './build';
import { bossIndex, downMob, eliteAt, targetAt } from './combat';
import { superArmor } from './elite';
import { kickJars } from './jars';
import { felled, hurt, kickable, kickPose, launch } from './kickHit';
import { bellyBump, flyingKick } from './kickMoves';
import { creditTo, SRC_KICK } from '../tally';

// The Holy Kick's rules (kick.ts holds the numbers): the kick itself, from a player's command,
// and the kicked bodies' flight, one step after the relic's ball. The kicker's is the line kick
// here; the fat monk's ring and the novice's flight are in systems/kickMoves.ts.

/** p kicks his monk's way if the charge is full; false when nothing happened. Its blows are the kick's own (tally.ts creditTo). */
export function holyKick(s: SimState, events: SimEvent[], p: Player): boolean {
  return creditTo(s, SRC_KICK, () => kick(s, events, p));
}

function kick(s: SimState, events: SimEvent[], p: Player): boolean {
  if (!kickReady(p) || p.dead || p.dash || s.outcome !== 'playing' || choosing(s)) return false;
  if (p.monk === 'fat') return bellyBump(s, events, p);
  if (p.monk === 'novice') return flyingKick(s, events, p);
  const i = kickable(s, p);
  if (i < 0) return false;
  const m = s.mobs[i];
  // with a boss up the body flies at the boss; otherwise straight on from him
  const boss = targetAt(s, bossIndex(s));
  let dx = boss ? boss.x - m.x : m.x - p.x;
  const dy = boss ? boss.y - m.y : m.y - p.y;
  if (dx === 0 && dy === 0) dx = p.facing;
  const d = dist(dx, dy) || 1;
  const vx = Math.trunc((dx * KICK.speed) / d);
  const vy = Math.trunc((dy * KICK.speed) / d);
  const { kind, x, y } = m;
  kickPose(p, m.x - p.x || dx);
  p.hurtCd = Math.max(p.hurtCd, endlessGuard(s.config, s.wave, MONK_KICK.kickGuard));
  downMob(s, events, i, p, true);
  const f = launch(s, events, p, kind, x, y, vx, vy, i);
  events.push({ type: 'holyKick', owner: p.owner, id: f.id, x, y, dx: vx, dy: vy });
  return true;
}

/** Moves every kicked body; a kick's last body coming down ends its chain (kickEnd). */
export function flyerSystem(s: SimState, events: SimEvent[]): void {
  const list = s.flyers;
  if (list.length > 0) {
    creditTo(s, SRC_KICK, () => {
      // bodies launched this tick are appended past n and fly from the next tick
      const n = list.length;
      let w = 0;
      for (let k = 0; k < n; k++) if (fly(s, events, list[k])) list[w++] = list[k];
      for (let k = n; k < list.length; k++) list[w++] = list[k];
      list.length = w;
    });
  }
  for (const p of s.players) {
    if (!p.chain || list.some((f) => f.owner === p.owner)) continue;
    events.push({ type: 'kickEnd', owner: p.owner, n: p.chain });
    p.chain = 0;
  }
}

/** One step of body f; false once it is down. */
function fly(s: SimState, events: SimEvent[], f: Flyer): boolean {
  const p = playerOf(s, f.owner);
  if (!p) return false;
  f.px = f.x;
  f.py = f.y;
  f.x += f.vx;
  f.y += f.vy;
  f.travel -= KICK.speed;
  if (walledRun(s.config)) {
    const lim = wallLimit(s.config);
    if (Math.abs(f.x) > lim.w || Math.abs(f.y) > lim.h) {
      f.x = within(f.x, lim.w);
      f.y = within(f.y, lim.h);
      burst(s, events, p, f, true);
      return false;
    }
  }
  kickJars(s, events, f.x, f.y);
  if (inStone(s, f.x, f.y)) {
    burst(s, events, p, f, true);
    return false;
  }
  const last = bossIndex(s);
  for (let i = 0; i <= last; i++) {
    if (f.hit.includes(i)) continue;
    const t = targetAt(s, i);
    if (!t) continue;
    const big = i >= s.mobs.length;
    const reach = big ? 2 * KICK.radius : KICK.radius;
    if (dist2(t.x - f.x, t.y - f.y) > reach * reach) continue;
    const src = { x: f.px, y: f.py };
    if (big) {
      const e = eliteAt(s, i);
      hurt(s, events, i, p, KICK.bigDamage, true, src);
      if (e && e.hp > 0 && !superArmor(e)) e.stun = Math.max(e.stun, KICK.stun);
      burst(s, events, p, f, false);
      return false;
    }
    f.hit.push(i);
    const { kind, x, y } = s.mobs[i];
    const before = events.length;
    hurt(s, events, i, p, KICK.damage, false, src);
    if (felled(events, before, i) && p.chain < KICK.bodies) {
      const a = normBrad(atan2B(f.vy, f.vx) + s.combat.range(-KICK.spread, KICK.spread));
      const vx = Math.trunc((cosB(a) * KICK.speed) / TRIG_ONE);
      launch(s, events, p, kind, x, y, vx, Math.trunc((sinB(a) * KICK.speed) / TRIG_ONE), i, f.range, f.pierce);
    }
    if (f.hit.length > f.pierce) return false;
  }
  return f.travel > 0;
}

/** Body f bursts: KICK.burstDamage to every mob within KICK.burstRadius it has not flown through. */
function burst(s: SimState, events: SimEvent[], p: Player, f: Flyer, wall: boolean): void {
  events.push({ type: 'kickBurst', owner: p.owner, x: f.x, y: f.y, radius: KICK.burstRadius, wall });
  const r2 = KICK.burstRadius * KICK.burstRadius;
  const src = { x: f.x, y: f.y };
  for (let i = 0; i < s.mobs.length; i++) {
    const t = targetAt(s, i);
    if (!t || f.hit.includes(i) || dist2(t.x - f.x, t.y - f.y) > r2) continue;
    hurt(s, events, i, p, KICK.burstDamage, false, src);
  }
}
