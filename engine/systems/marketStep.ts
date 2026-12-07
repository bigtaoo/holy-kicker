// The ghost market's per-tick mob step (the mobs and their rules: market.ts): the Wuchang pair's
// chain hurts, umbrellas fly, the peddler flees. Kept apart from market.ts, which the horde step
// and combat read for stillness and chains, since this step hurts heroes through players.ts.
import { MARKET, MOB_KINDS, VIEW, VIEW_WIDE } from '../config';
import type { SimEvent } from '../events';
import { dist, isqrt } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { mutatorSpeed } from '../mutators';
import type { Mob, SimState } from '../state';
import { mobSpeed } from './frost';
import { inView, nearestPlayer } from './horde';
import { chainOf, unlink } from './market';
import { hurtPlayer, mobHurt } from './players';

/** The ghost-market mobs' own steps, after the horde's (a stunned one stands; the chain still hurts, the peddler's time still runs). */
export function marketSystem(s: SimState, events: SimEvent[]): void {
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (m.hp <= 0) continue;
    if (m.kind === 'wuchang') stepWuchang(s, m, i, events);
    else if (m.kind === 'peddler') flee(s, m, events);
    else if (m.stun > 0) continue;
    else if (m.kind === 'umbrella') fly(s, m);
  }
}

/** Rage once the partner fell; else the chain pulls the two together when stretched, and the first of them hurts a hero on it. */
function stepWuchang(s: SimState, m: Mob, i: number, events: SimEvent[]): void {
  if (m.vx >= 0 && chainOf(s.mobs, i) < 0) unlink(m, events);
  if (m.vx < 0) {
    m.haste = Math.max(m.haste, 2);
    return;
  }
  const o = s.mobs[m.vx];
  const k = MARKET.pair;
  const d = dist(o.x - m.x, o.y - m.y);
  if (d > k.reach) {
    const tug = Math.min(k.tug, (d - k.reach) >> 1);
    m.x += Math.trunc(((o.x - m.x) * tug) / d);
    m.y += Math.trunc(((o.y - m.y) * tug) / d);
  }
  if (m.vx < i) return;
  for (const p of s.players) {
    if (p.dead || !nearLine(p.x - m.x, p.y - m.y, o.x - m.x, o.y - m.y, k.width)) continue;
    const near = dist(p.x - m.x, p.y - m.y) <= dist(p.x - o.x, p.y - o.y) ? m : o;
    hurtPlayer(s, events, p.owner, mobHurt(s), 'mob', near.x, near.y);
  }
}

/** Whether (rx, ry) lies within `width` of the segment from the origin to (ax, ay). */
export function nearLine(rx: number, ry: number, ax: number, ay: number, width: number): boolean {
  const dot = rx * ax + ry * ay;
  const len2 = ax * ax + ay * ay;
  if (dot <= 0 || len2 === 0) return rx * rx + ry * ry <= width * width;
  if (dot >= len2) return (rx - ax) * (rx - ax) + (ry - ay) * (ry - ay) <= width * width;
  return Math.abs(rx * ay - ry * ax) <= width * isqrt(len2);
}

/** Straight on, turning back at the edge of the nearest hero's screen when heading further out. */
function fly(s: SimState, m: Mob): void {
  const p = nearestPlayer(s.players, m.x, m.y);
  const base = MOB_KINDS.umbrella.speed;
  if (m.vx === 0 && m.vy === 0) {
    const a = (atan2B(p.y - m.y, p.x - m.x) + s.ai.range(-MARKET.umbrella.jitter, MARKET.umbrella.jitter)) & (BRAD_FULL - 1);
    m.vx = Math.trunc((cosB(a) * base) / TRIG_ONE);
    m.vy = Math.trunc((sinB(a) * base) / TRIG_ONE);
  }
  const v = mutatorSpeed(mobSpeed(m), s.config.mutator);
  m.x += Math.trunc((m.vx * v) / base);
  m.y += Math.trunc((m.vy * v) / base);
  if (inView(s, p, m.x, m.y)) return;
  const box = s.config.wide === true ? VIEW_WIDE : VIEW;
  const dx = m.x - p.x;
  const dy = m.y - p.y;
  if ((dx > box.halfW && m.vx > 0) || (dx < -box.halfW && m.vx < 0)) m.vx = -m.vx;
  if ((dy > box.halfH && m.vy > 0) || (dy < -box.halfH && m.vy < 0)) m.vy = -m.vy;
}

/** Straight away from the nearest hero (not while stunned); gone once its time runs out, stunned or not. */
function flee(s: SimState, m: Mob, events: SimEvent[]): void {
  if (--m.t <= 0) {
    m.hp = 0;
    m.t = 0;
    events.push({ type: 'escape', x: m.x, y: m.y });
    return;
  }
  if (m.stun > 0) return;
  const p = nearestPlayer(s.players, m.x, m.y);
  const dx = m.x - p.x;
  const dy = m.y - p.y;
  const d = dist(dx, dy);
  const v = mutatorSpeed(mobSpeed(m), s.config.mutator);
  if (d === 0) m.x += v;
  else {
    m.x += Math.trunc((dx * v) / d);
    m.y += Math.trunc((dy * v) / d);
  }
}
