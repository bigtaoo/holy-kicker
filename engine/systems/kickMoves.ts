import { HERO } from '../config';
import { endlessGuard } from '../endless';
import type { SimEvent } from '../events';
import { KICK, MONK_KICK } from '../kick';
import { dist, dist2 } from '../math/fixed';
import { cosB, sinB, TRIG_ONE, atan2B } from '../math/trig';
import type { Player } from '../player';
import type { SimState } from '../state';
import { clamShut } from './bog';
import { bossIndex, downMob, eliteAt, targetAt } from './combat';
import { superArmor } from './elite';
import { mobStill } from './still';
import { hurt, kickable, kickPose, launch } from './kickHit';
import { creditTo, SRC_KICK } from '../tally';

// The fat monk's and the novice's Holy Kicks (kick.ts MONK_KICK holds the numbers; the kicker's
// line kick is systems/holyKick.ts). Belly Bump: every mob around the fat monk flies straight out
// from him as a kicked body, and the big ones beside him are struck and stunned. Flying Kick: the
// novice himself flies along the way he runs (else at the mob he would kick, else the way he faces),
// untouchable, striking every mob he passes and pushing it aside, until he lands or a big one stops him.

/** The fat monk's ring (dealt inside holyKick's credit to the kick); false with no mob near enough. */
export function bellyBump(s: SimState, events: SimEvent[], p: Player): boolean {
  const r2 = MONK_KICK.ringReach * MONK_KICK.ringReach;
  const near: { i: number; d: number }[] = [];
  for (let i = 0; i < s.mobs.length; i++) {
    const t = targetAt(s, i);
    if (!t || clamShut(s.mobs[i])) continue;
    const d = dist2(t.x - p.x, t.y - p.y);
    if (d <= r2) near.push({ i, d });
  }
  if (near.length === 0) return false;
  near.sort((a, b) => a.d - b.d || a.i - b.i);
  near.length = Math.min(near.length, MONK_KICK.ringBodies);
  kickPose(p, 0);
  p.hurtCd = Math.max(p.hurtCd, endlessGuard(s.config, s.wave, MONK_KICK.ringGuard));
  events.push({ type: 'kickRing', owner: p.owner, x: p.x, y: p.y, radius: MONK_KICK.ringReach, n: near.length });
  // the big ones first, while the elites' target numbers still stand
  const big = s.elites.filter((e) => dist2(e.x - p.x, e.y - p.y) <= r2);
  for (const e of big) {
    const i = s.mobs.length + s.elites.indexOf(e);
    if (i < s.mobs.length || !targetAt(s, i)) continue;
    hurt(s, events, i, p, KICK.bigDamage, true, p);
    if (e.hp > 0 && !superArmor(e)) e.stun = Math.max(e.stun, KICK.stun);
  }
  const b = bossIndex(s);
  const boss = targetAt(s, b);
  if (boss && dist2(boss.x - p.x, boss.y - p.y) <= r2) hurt(s, events, b, p, KICK.bigDamage, true, p);
  for (const { i } of near) {
    const m = s.mobs[i];
    if (!targetAt(s, i)) continue;
    const { kind, x, y } = m;
    let dx = x - p.x;
    const dy = y - p.y;
    if (dx === 0 && dy === 0) dx = p.facing;
    const d = dist(dx, dy) || 1;
    downMob(s, events, i, p, true);
    const vx = Math.trunc((dx * KICK.speed) / d);
    launch(s, events, p, kind, x, y, vx, Math.trunc((dy * KICK.speed) / d), i, MONK_KICK.ringRange, MONK_KICK.ringPierce);
  }
  return true;
}

/** The novice sets off on his Flying Kick (always: he needs no mob to kick). */
export function flyingKick(s: SimState, events: SimEvent[], p: Player): boolean {
  let a = p.moveBrad;
  if (p.moveMag <= HERO.moveMag) {
    const i = kickable(s, p);
    a = i >= 0 ? atan2B(s.mobs[i].y - p.y, s.mobs[i].x - p.x) : p.facing < 0 ? 32768 : 0;
  }
  const step = Math.trunc(MONK_KICK.dashRange / MONK_KICK.dashTicks);
  const vx = Math.trunc((cosB(a) * step) / TRIG_ONE);
  const vy = Math.trunc((sinB(a) * step) / TRIG_ONE);
  kickPose(p, vx);
  p.dash = { vx, vy, left: MONK_KICK.dashTicks, hit: [] };
  p.hurtCd = Math.max(p.hurtCd, endlessGuard(s.config, s.wave, MONK_KICK.dashTicks + MONK_KICK.dashGuard));
  events.push({ type: 'kickDash', owner: p.owner, x: p.x, y: p.y, dx: vx, dy: vy, ticks: MONK_KICK.dashTicks });
  return true;
}

/** One tick of the novice's flight (systems/players.ts movePlayers, in place of his walk). */
export function dashStep(s: SimState, events: SimEvent[], p: Player): void {
  const d = p.dash!;
  p.vx = d.vx;
  p.vy = d.vy;
  p.x += d.vx;
  p.y += d.vy;
  d.left--;
  const stopped = creditTo(s, SRC_KICK, () => strike(s, events, p, d));
  if (!stopped && d.left > 0) return;
  events.push({ type: 'kickDashEnd', owner: p.owner, x: p.x, y: p.y, hits: d.hit.length, stopped });
  p.dash = undefined;
}

/** What the flying novice strikes this tick; true when a big one stopped him. */
function strike(s: SimState, events: SimEvent[], p: Player, d: NonNullable<Player['dash']>): boolean {
  const r2 = MONK_KICK.dashRadius * MONK_KICK.dashRadius;
  const big2 = 4 * KICK.radius * KICK.radius;
  const from = { x: p.px, y: p.py };
  const last = bossIndex(s);
  for (let i = 0; i <= last; i++) {
    if (d.hit.includes(i)) continue;
    const t = targetAt(s, i);
    if (!t) continue;
    const dd = dist2(t.x - p.x, t.y - p.y);
    if (i >= s.mobs.length) {
      if (dd > big2) continue;
      const e = eliteAt(s, i);
      hurt(s, events, i, p, KICK.bigDamage, true, from);
      if (e && e.hp > 0 && !superArmor(e)) e.stun = Math.max(e.stun, KICK.stun);
      return true;
    }
    if (dd > r2) continue;
    d.hit.push(i);
    const m = s.mobs[i];
    const x0 = m.x;
    const y0 = m.y;
    hurt(s, events, i, p, MONK_KICK.dashDamage, false, from);
    // one still standing where it was is pushed aside, to the side of the line it stands on
    if (m.hp <= 0 || m.x !== x0 || m.y !== y0 || mobStill(m)) continue;
    const side = d.vx * (m.y - p.y) - d.vy * (m.x - p.x) < 0 ? -1 : 1;
    const v = dist(d.vx, d.vy) || 1;
    m.x += Math.trunc((-d.vy * side * MONK_KICK.dashPush) / v);
    m.y += Math.trunc((d.vx * side * MONK_KICK.dashPush) / v);
  }
  return false;
}
