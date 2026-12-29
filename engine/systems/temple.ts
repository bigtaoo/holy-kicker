import { mapOf, TEMPLE, VIEW, VIEW_WIDE } from '../config';
import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { walledRun } from '../walls';
import type { Mob, Player, SimState } from '../state';
import { nearestGem, takeGem } from './drops';
import { splitInto, standing } from './ghost';
import { nearestPlayer, wideRun } from './horde';
import { join } from './snow';
import { isBossWave, isMidBoss } from './waves';

// Chapter 1's temple mobs (docs/enemies.md "Enemies"; tuning in TEMPLE). The ghost jar breaks
// into wisps as it falls (downMob). Rat tides run a line of rats straight across the screen;
// rats fall to any hit and go for good once past. The hungry ghost goes for the nearest gem
// and eats it, dropping all it ate and more when it falls. The night crow hovers at range,
// stares along a line at the hero and dives down it. The tomb beast, slow and tough, shoves
// through the crowd (hordeSystem's heavy). Rats, a staring or diving crow and a hungry ghost
// going for a gem move here, not in the horde step.

/** A ghost jar fell at (x, y): it breaks into wisps, as many as there is room for. */
export function jarBreaks(s: SimState, x: number, y: number): void {
  const k = TEMPLE.jar;
  const n = Math.min(k.wisps, k.maxWisps - standing(s, 'swarm'));
  if (n > 0) splitInto(s, 'swarm', n, k.spread, x, y);
}

/** Whether wave `wave` brings a rat tide: on the temple map from TEMPLE.rats.from, every few waves, never with a boss nor in the arena. */
export function ratWave(s: SimState, wave: number): boolean {
  const c = s.config;
  const r = TEMPLE.rats;
  if (c.waves === 0 || walledRun(c) || mapOf(c.chapter) !== 1 || wave < r.from || (wave - r.from) % r.every !== 0) return false;
  return !isBossWave(wave, c.waves) && !isMidBoss(wave, c.waves);
}

/** A rat tide: TEMPLE.rats.count rats in a line come in just off one side of p's screen and run across it. */
export function ratTide(s: SimState, p: Player, events: SimEvent[] | null): void {
  const r = TEMPLE.rats;
  const half = (wideRun(s) ? VIEW_WIDE : VIEW).halfW + r.margin;
  const from = s.ai.int(2) === 0 ? -1 : 1;
  const y = p.y + s.ai.range(-r.lane, r.lane);
  const life = Math.trunc((2 * half + r.count * r.gap) / r.speed) + 1;
  for (let k = 0; k < r.count; k++) {
    const m = join(s, 'rat', p.x + from * (half + k * r.gap), y + s.ai.range(-r.jitter, r.jitter));
    startRat(m, -from, life);
  }
  events?.push({ type: 'rats', x: p.x + from * half, y, dir: -from });
}

/** Whether mob `m` moves here this tick rather than with the horde. */
export function templeStill(m: Mob): boolean {
  if (m.kind === 'rat') return true;
  if (m.kind === 'crow') return m.t !== 0 && m.t <= TEMPLE.crow.warn;
  return m.kind === 'hungry' && m.t === 1;
}

/** The temple mobs' own steps, after the horde's (a stunned one waits). */
export function templeSystem(s: SimState, events: SimEvent[]): void {
  for (const m of s.mobs) {
    if (m.hp <= 0 || m.stun > 0) continue;
    if (m.kind === 'rat') runRat(m);
    else if (m.kind === 'crow') stepCrow(s, m, events);
    else if (m.kind === 'hungry') stepHungry(s, m, events);
  }
}

/** Rat m starts its run: along x toward `dir`, for `life` ticks. */
export function startRat(m: Mob, dir: number, life: number): void {
  m.vx = dir * TEMPLE.rats.speed;
  m.vy = 0;
  m.t = life;
}

/** A rat runs on, and is gone (health 0, like a fallen shard) when its run is over. */
function runRat(m: Mob): void {
  m.x += m.vx;
  m.y += m.vy;
  if (--m.t <= 0) m.hp = 0;
}

/** Ticks to a night crow's next stare. */
export function crowCooldown(s: SimState): number {
  return TEMPLE.crow.cooldown + s.ai.int(TEMPLE.crow.spread + 1);
}

/**
 * A night crow counts down while its hero is in range; with `warn` left it fixes its line on him
 * and stares along it, then dives down it (t below 0) and starts over.
 */
function stepCrow(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = TEMPLE.crow;
  if (m.t === 0) {
    m.t = crowCooldown(s);
  } else if (m.t < 0) {
    m.x += m.vx;
    m.y += m.vy;
    if (++m.t === 0) m.t = crowCooldown(s);
  } else if (m.t > k.warn) {
    const p = nearestPlayer(s.players, m.x, m.y);
    const d = dist(p.x - m.x, p.y - m.y);
    if (d > k.range || --m.t > k.warn) return;
    m.vx = Math.trunc(((p.x - m.x) * k.diveSpeed) / (d || 1));
    m.vy = Math.trunc(((p.y - m.y) * k.diveSpeed) / (d || 1));
  } else if (--m.t === 0) {
    m.t = -k.diveTicks;
    events.push({ type: 'dive', x: m.x, y: m.y });
  }
}

/** A hungry ghost goes for the nearest gem in sight (t 1, from the next tick on) and eats one within reach. */
function stepHungry(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = TEMPLE.hungry;
  const g = nearestGem(s, m.x, m.y, k.sight);
  if (!g) {
    m.t = 0;
    return;
  }
  let d = dist(g.x - m.x, g.y - m.y);
  if (m.t === 1 && d > 0) {
    const step = Math.min(d, k.seekSpeed);
    m.x += Math.trunc(((g.x - m.x) * step) / d);
    m.y += Math.trunc(((g.y - m.y) * step) / d);
    d = dist(g.x - m.x, g.y - m.y);
  }
  m.t = 1;
  if (d > k.reach) return;
  m.ate += g.value;
  takeGem(s, g);
  events.push({ type: 'gulp', x: g.x, y: g.y });
}
