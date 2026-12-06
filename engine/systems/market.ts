import { HORDE, mapOf, MARKET, MOB_KINDS, VIEW, VIEW_WIDE } from '../config';
import type { SimEvent } from '../events';
import { dist, isqrt } from '../math/fixed';
import { BRAD_FULL, BRAD_QUARTER, atan2B, cosB, sinB, TRIG_ONE } from '../math/trig';
import { mutatorSpeed } from '../mutators';
import { arenaRun } from '../arena';
import { teleport, type Mob, type Player, type SimState } from '../state';
import { dropGem } from './drops';
import { mobSpeed } from './frost';
import { standing } from './ghost';
import { inView, nearestPlayer } from './horde';
import { hurtPlayer, mobHurt } from './players';
import { join } from './snow';
import { isBossWave, isMidBoss } from './waves';

// Chapter 4's ghost-market mobs (docs/content.md "Enemies"; tuning in MARKET). A Wuchang pair
// walks in chained together (`vx` the partner's index, -1 once it fell; `vy` 0 white, 1 black):
// the chain between them hurts, and felling one leaves the other raging. A paper umbrella flies
// straight on (`vx`, `vy` a tick, at its kind's speed), turning back at the edge of the hero's
// screen. The ghost peddler flees the hero (`t` ticks left before it is gone) and spills a pile
// of gems when it falls. Umbrellas and peddlers move here, not in the horde step.

/** Whether mob `m` keeps out of the horde step: umbrellas and the peddler move on their own. */
export function marketStill(m: Mob): boolean {
  return m.kind === 'umbrella' || m.kind === 'peddler';
}

/** The index of Wuchang i's living partner, while both stand (the chain between them shows), else -1. */
export function chainOf(mobs: readonly Mob[], i: number): number {
  const m = mobs[i];
  if (m.kind !== 'wuchang' || m.hp <= 0 || m.vx < 0) return -1;
  const o = mobs[m.vx];
  return o && o.kind === 'wuchang' && o.hp > 0 ? m.vx : -1;
}

/** A Wuchang whose partner fell: it runs fast until it falls. */
export function raging(m: Mob): boolean {
  return m.kind === 'wuchang' && m.hp > 0 && m.vx < 0;
}

function marketWave(s: SimState, wave: number, from: number, every: number): boolean {
  const c = s.config;
  if (c.waves === 0 || arenaRun(c) || mapOf(c.chapter) !== 4 || wave < from || (wave - from) % every !== 0) return false;
  return !isBossWave(wave, c.waves) && !isMidBoss(wave, c.waves);
}

/** Whether wave `wave` brings a Wuchang pair: on the ghost market from MARKET.pair.from, every few waves, never with a boss nor in the arena. */
export function pairWave(s: SimState, wave: number): boolean {
  return marketWave(s, wave, MARKET.pair.from, MARKET.pair.every);
}

/** Whether wave `wave` brings the ghost peddler (as pairWave, on its own waves). */
export function peddlerWave(s: SimState, wave: number): boolean {
  return marketWave(s, wave, MARKET.peddler.from, MARKET.peddler.every);
}

/** A Wuchang pair comes in just off p's screen, side by side across the way to him (while there is room). */
export function pairUp(s: SimState, p: Player, events: SimEvent[] | null): void {
  const k = MARKET.pair;
  // a survivor stops pointing at its fallen partner before that one rises in a new pair
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (m.kind === 'wuchang' && m.hp > 0 && m.vx >= 0 && chainOf(s.mobs, i) < 0) unlink(m, events);
  }
  if (standing(s, 'wuchang') + 2 > k.maxStanding) return;
  const a = s.ai.int(BRAD_FULL);
  const r = HORDE.ringMin;
  const cx = p.x + Math.trunc((cosB(a) * r) / TRIG_ONE);
  const cy = p.y + Math.trunc((sinB(a) * r) / TRIG_ONE);
  const ox = Math.trunc((cosB(a + BRAD_QUARTER) * k.gap) / (2 * TRIG_ONE));
  const oy = Math.trunc((sinB(a + BRAD_QUARTER) * k.gap) / (2 * TRIG_ONE));
  const w = join(s, 'wuchang', cx - ox, cy - oy);
  const b = join(s, 'wuchang', cx + ox, cy + oy);
  w.vx = s.mobs.indexOf(b);
  w.vy = 0;
  b.vx = s.mobs.indexOf(w);
  b.vy = 1;
  events?.push({ type: 'pair', x: cx, y: cy });
}

/** The ghost peddler turns up MARKET.peddler.near from p, on his screen (one at a time). */
export function peddlerComes(s: SimState, p: Player, events: SimEvent[] | null): void {
  const k = MARKET.peddler;
  if (standing(s, 'peddler') > 0) return;
  const a = s.ai.int(BRAD_FULL);
  const m = join(s, 'peddler', p.x + Math.trunc((cosB(a) * k.near) / TRIG_ONE), p.y + Math.trunc((sinB(a) * k.near) / TRIG_ONE));
  m.t = k.escape;
  events?.push({ type: 'peddler', x: m.x, y: m.y });
}

/** The peddler fell: its gems spill around (x, y). */
export function spill(s: SimState, x: number, y: number): void {
  const k = MARKET.peddler;
  const a0 = s.ai.int(BRAD_FULL);
  for (let j = 0; j < k.gems; j++) {
    const a = a0 + Math.trunc((j * BRAD_FULL) / k.gems);
    dropGem(s, x + Math.trunc((cosB(a) * k.spill) / TRIG_ONE), y + Math.trunc((sinB(a) * k.spill) / TRIG_ONE), k.value);
  }
}

/**
 * Mob `m` came back around hero `p` (horde.ts): an eye pillar walks in again, and a Wuchang's
 * partner comes along, just beyond it on the way out from him (so off his screen too).
 */
export function cameBack(s: SimState, p: Player, m: Mob): void {
  if (m.kind === 'eyepillar') m.t = 0;
  const j = m.kind === 'wuchang' ? chainOf(s.mobs, s.mobs.indexOf(m)) : -1;
  if (j < 0) return;
  const dx = m.x - p.x;
  const dy = m.y - p.y;
  const d = dist(dx, dy);
  const gap = MARKET.pair.gap;
  if (d === 0) teleport(s.mobs[j], m.x + gap, m.y);
  else teleport(s.mobs[j], m.x + Math.trunc((dx * gap) / d), m.y + Math.trunc((dy * gap) / d));
}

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

function unlink(m: Mob, events: SimEvent[] | null): void {
  m.vx = -1;
  events?.push({ type: 'rage', x: m.x, y: m.y });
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
