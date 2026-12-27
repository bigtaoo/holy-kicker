import { mapOf, MARSH } from '../config';
import type { SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { walledRun } from '../walls';
import type { Mob, Player, SimState } from '../state';
import { standing } from './ghost';
import { nearestPlayer } from './horde';
import { join } from './snow';
import { isBossWave, isMidBoss } from './waves';

// Chapter 2's marsh mobs (docs/enemies.md "Enemies"; tuning in MARSH). The clam crawls shut,
// when every hit glances off it (combat.ts damage), then sits open and can be hurt; it drops a
// pearl (downMob). The leech latches on next to the hero and rides along, so running does not
// shake it off. Mosquito rings put a circle of mosquitoes around the hero that hover, then close
// in. A clam (`t` above 0 shut, below 0 open), a latched leech (`t` 1, held at `vx`, `vy` off the
// hero) and a hovering mosquito (`t` ticks left) count down here, not in the horde step.

/** A clam is shut: hits glance off it. */
export function clamShut(m: Mob): boolean {
  return m.kind === 'clam' && m.t > 0 && m.hp > 0;
}

/** Ticks a clam stays shut. */
export function clamTimer(s: SimState): number {
  return MARSH.clam.shut + s.ai.int(MARSH.clam.spread + 1);
}

/** A leech riding a hero. */
export function latched(m: Mob): boolean {
  return m.kind === 'leech' && m.t > 0 && m.hp > 0;
}

/**
 * Whether wave `wave` brings a mosquito ring: on the marsh map from MARSH.mosquito.from, every few waves,
 * never with a boss nor in the arena.
 */
export function mosquitoWave(s: SimState, wave: number): boolean {
  const c = s.config;
  const k = MARSH.mosquito;
  if (c.waves === 0 || walledRun(c) || mapOf(c.chapter) !== 2 || wave < k.from || (wave - k.from) % k.every !== 0) return false;
  return !isBossWave(wave, c.waves) && !isMidBoss(wave, c.waves);
}

/** A mosquito ring: up to MARSH.mosquito.count mosquitoes evenly around p, hovering before they close in. */
export function mosquitoRing(s: SimState, p: Player, events: SimEvent[] | null): void {
  const k = MARSH.mosquito;
  const n = Math.min(k.count, k.maxStanding - standing(s, 'mosquito'));
  if (n <= 0) return;
  const a0 = s.ai.int(BRAD_FULL);
  for (let j = 0; j < n; j++) {
    const a = a0 + Math.trunc((j * BRAD_FULL) / n);
    const m = join(s, 'mosquito', p.x + Math.trunc((cosB(a) * k.radius) / TRIG_ONE), p.y + Math.trunc((sinB(a) * k.radius) / TRIG_ONE));
    m.t = k.hover;
  }
  events?.push({ type: 'mosquitoes', x: p.x, y: p.y, radius: MARSH.mosquito.radius });
}

/** Whether mob `m` keeps out of the horde step this tick: an open clam sits, a latched leech rides, a mosquito hovers. */
export function bogStill(m: Mob): boolean {
  if (m.kind === 'clam') return m.t < 0;
  return (m.kind === 'leech' || m.kind === 'mosquito') && m.t > 0;
}

/** The marsh mobs' own steps, after the horde's (a stunned one waits, but a latched leech holds on). */
export function bogSystem(s: SimState, events: SimEvent[]): void {
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    if (m.kind === 'leech') stepLeech(s, m, events);
    if (m.stun > 0) continue;
    if (m.kind === 'clam') stepClam(s, m);
    else if (m.kind === 'mosquito' && m.t > 0) m.t--;
  }
}

/** Shut, then open, then shut again. */
function stepClam(s: SimState, m: Mob): void {
  if (m.t > 0) {
    if (--m.t === 0) m.t = -MARSH.clam.open;
  } else if (m.t < 0) {
    if (++m.t === 0) m.t = clamTimer(s);
  } else m.t = clamTimer(s);
}

/** Leeches riding p. */
function riders(s: SimState, p: Player): number {
  const r2 = MARSH.leech.slip * MARSH.leech.slip;
  let n = 0;
  for (const m of s.mobs) if (latched(m) && dist2(m.x - p.x, m.y - p.y) <= r2) n++;
  return n;
}

/**
 * A leech in reach latches on where it touched; a latched one rides along, and lets go once knocked away (a
 * revive) or the hero is down.
 */
function stepLeech(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = MARSH.leech;
  const p = nearestPlayer(s.players, m.x, m.y);
  const d2 = dist2(m.x - p.x, m.y - p.y);
  if (m.t > 0) {
    if (p.dead || d2 > k.slip * k.slip) m.t = 0;
    else {
      m.x = p.x + m.vx;
      m.y = p.y + m.vy;
    }
    return;
  }
  if (p.dead || m.stun > 0 || d2 > k.reach * k.reach || riders(s, p) >= k.max) return;
  const d = dist(m.x - p.x, m.y - p.y) || 1;
  m.vx = Math.trunc(((m.x - p.x) * k.hold) / d);
  m.vy = Math.trunc(((m.y - p.y) * k.hold) / d);
  m.t = 1;
  m.x = p.x + m.vx;
  m.y = p.y + m.vy;
  events.push({ type: 'latch', x: m.x, y: m.y });
}
