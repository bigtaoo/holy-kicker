import { FROST, MOB_KINDS, WOLF_LEADER } from '../config';
import type { SimEvent } from '../events';
import { dist2 } from '../math/fixed';
import { underground, type Mob, type Player, type SimState } from '../state';
import { comeBack, nearestPlayer } from './horde';

// Chapter 3's snow mobs (docs/content.md "Enemies"; tuning in FROST). The snowball rolls
// faster and bigger the longer it rolls (`t` its rolling ticks) and bursts on the hero (the
// contact step), rolling in again from the ring. The frost child's breath slows a hero near it
// (movePlayers). The ice tomb stands frozen (`t` ticks left; it cannot be hit nor walks), then
// bursts out, running fast for a moment, when the hero comes near or its wait runs out.

/** Snowball m's roll, 0 to 100 percent of FROST.snowball.grow. */
export function rolled(m: Mob): number {
  const g = FROST.snowball.grow;
  return Math.trunc((Math.min(m.t, g) * 100) / g);
}

/**
 * How fast mob `m` walks: its kind's speed, a snowball faster as it rolls, faster still while hasted (a howl,
 * an ice tomb bursting out).
 */
export function mobSpeed(m: Mob): number {
  let v = MOB_KINDS[m.kind].speed;
  if (m.kind === 'snowball') v = Math.trunc((v * (100 + Math.trunc(((FROST.snowball.topPercent - 100) * rolled(m)) / 100))) / 100);
  return m.haste > 0 ? Math.trunc((v * WOLF_LEADER.hastePercent) / 100) : v;
}

/** An ice tomb still frozen: it cannot be hit, hurts no one and stands. */
export function frozen(m: Mob): boolean {
  return m.kind === 'icetomb' && m.t > 0 && m.hp > 0;
}

/** What snowball m hits for, from a mob's blow `blow`: more the further it rolled. */
export function snowballBlow(m: Mob, blow: number): number {
  return Math.trunc((blow * (100 + Math.trunc(((FROST.snowball.blowPercent - 100) * rolled(m)) / 100))) / 100);
}

/** Snowball m burst on hero p: it rolls in again, small, from the ring. */
export function burst(s: SimState, m: Mob, p: Player, events: SimEvent[]): void {
  events.push({ type: 'snowburst', x: m.x, y: m.y });
  m.t = 0;
  comeBack(s, p, m);
}

/** Percent of his speed hero p keeps: less within a frost child's breath. */
export function chill(s: SimState, p: Player): number {
  const r2 = FROST.frostchild.radius * FROST.frostchild.radius;
  for (const m of s.mobs) {
    if (m.kind === 'frostchild' && !underground(m) && dist2(m.x - p.x, m.y - p.y) <= r2) return 100 - FROST.frostchild.slowPercent;
  }
  return 100;
}

/** The snow mobs' own steps, after the horde's: snowballs roll on (not while stunned), ice tombs wait or burst out. */
export function frostSystem(s: SimState, events: SimEvent[]): void {
  const k = FROST.icetomb;
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    if (m.kind === 'snowball' && m.stun === 0 && m.t < FROST.snowball.grow) m.t++;
    if (!frozen(m)) continue;
    const p = nearestPlayer(s.players, m.x, m.y);
    const near = !p.dead && dist2(m.x - p.x, m.y - p.y) <= k.wake * k.wake;
    if (--m.t > 0 && !near) continue;
    m.t = 0;
    m.haste = k.burst;
    events.push({ type: 'thaw', x: m.x, y: m.y });
  }
}
