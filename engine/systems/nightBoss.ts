import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { atan2B, cosB, sinB, TRIG_ONE } from '../math/trig';
import { BELL, OGRE, PUPPETEER, TURTLE, type NightKind, type NightMove } from '../night';
import { underground, type Boss, type Mob, type Night, type SimState } from '../state';
import { credit, SRC_MAP } from '../tally';
import { clamShut } from './bog';
import { frozen } from './frost';
import { mapHit, hpPct } from './hazards';

// What the four night bosses (night.ts) share: their state, the turn from walking to an attack
// and back, their blows on the horde (booked to the map's damage source, like the ground's
// hazards, never to an elite or a boss) and slow bullet fans.

export function newNight(): Night {
  return { move: 'toll', legs: 0, dx: TRIG_ONE, dy: 0, weak: 0, cuts: 0, cutAt: -1, pillars: [] };
}

/** A night boss's rest between attacks. */
export function nightCooldown(kind: NightKind): number {
  return kind === 'bell' ? BELL.cooldown : kind === 'turtle' ? TURTLE.cooldown : kind === 'ogre' ? OGRE.cooldown : PUPPETEER.cooldown;
}

/** Steps `b` toward (tx, ty) by up to `speed`, stopping `stop` short. */
export function approach(b: { x: number; y: number }, tx: number, ty: number, speed: number, stop: number): void {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = dist(dx, dy);
  if (d <= stop) return;
  const step = Math.min(speed, d - stop);
  b.x += Math.trunc((dx * step) / d);
  b.y += Math.trunc((dy * step) / d);
}

/** Starts winding up `move`. */
export function windUp(b: Boss, move: NightMove, events: SimEvent[]): void {
  b.phase = 'windup';
  b.t = 0;
  b.night!.move = move;
  events.push({ type: 'bossWindup' });
}

/** The attack is over: it stands open for `weak` ticks (0 for none), then rests. */
export function recover(b: Boss, weak: number): void {
  b.phase = 'recover';
  b.t = 0;
  b.night!.weak = weak;
}

/**
 * Ticks the shared clocks and ends a rest after `rest` ticks (and the open time) with a
 * cooldown; true while it rests.
 */
export function resting(b: Boss, rest: number): boolean {
  const n = b.night!;
  if (n.weak > 0) n.weak--;
  if (b.phase !== 'recover') return false;
  if (b.t >= rest && n.weak === 0) {
    b.phase = 'walk';
    b.t = 0;
    b.cooldown = nightCooldown(b.kind as NightKind);
  }
  return true;
}

/** Whether horde mob `m` can be hit by a boss's attack now (puppets never). */
function open(m: Mob): boolean {
  return m.kind !== 'puppet' && m.hp > 0 && !underground(m) && !frozen(m) && !clamShut(m);
}

/**
 * Every open horde mob `inside` loses `pct` percent of a mob's health this wave (booked to the
 * map), and `then` runs on each still standing.
 */
export function strikeMobs(s: SimState, events: SimEvent[], pct: number, inside: (m: Mob) => boolean, then?: (m: Mob) => void): void {
  const was = s.credit;
  credit(s, SRC_MAP);
  const value = hpPct(s, pct);
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (!open(m) || !inside(m)) continue;
    mapHit(s, events, i, value);
    if (then && m.hp > 0) then(m);
  }
  s.credit = was;
}

/** A fan of `n` bullets `step` brads apart at `speed` from (x, y) toward (tx, ty); `puppet` ones hurt less. */
export function slowFan(s: SimState, x: number, y: number, tx: number, ty: number, n: number, step: number, speed: number,
  puppet = false): void {
  const aim = atan2B(ty - y, tx - x);
  for (let i = 0; i < n; i++) {
    const a = aim + Math.trunc(((2 * i - (n - 1)) * step) / 2);
    const vx = Math.trunc((cosB(a) * speed) / TRIG_ONE);
    const vy = Math.trunc((sinB(a) * speed) / TRIG_ONE);
    s.bullets.push(puppet ? { x, y, px: x, py: y, vx, vy, age: 0, puppet: true } : { x, y, px: x, py: y, vx, vy, age: 0 });
  }
}

/** The unit vector (TRIG_ONE) from (x, y) toward (tx, ty), along x when they meet. */
export function unit(x: number, y: number, tx: number, ty: number): { dx: number; dy: number } {
  const d = dist(tx - x, ty - y);
  return d > 0 ? { dx: Math.trunc(((tx - x) * TRIG_ONE) / d), dy: Math.trunc(((ty - y) * TRIG_ONE) / d) } : { dx: TRIG_ONE, dy: 0 };
}

/** A night boss went down: its pillars crumble and its puppets tear. */
export function nightDown(s: SimState, b: Boss): void {
  b.night!.pillars = [];
  b.night!.weak = 0;
  for (const m of s.mobs) if (m.kind === 'puppet') m.hp = 0;
}
