import { CASTER, ELITE, HORDE, PACE, PEAK, SHOOTER, TEMPLE, VIEW, VIEW_WIDE, WAVES, WIDE_RING } from '../config';
import type { SimEvent } from '../events';
import { SpatialGrid } from '../grid';
import { dist, dist2, isqrt } from '../math/fixed';
import { cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Prng } from '../math/prng';
import { teleport, underground, type Body, type Mob, type Player, type SimState } from '../state';
import { mutatorSpeed } from '../mutators';
import { arenaRun, gatePoint } from '../arena';
import { bogStill, bogSystem } from './bog';
import { frostSystem, frozen, mobSpeed } from './frost';
import { cameBack, marketStill, marketSystem } from './market';
import { peakStill, peakSystem } from './peak';
import { templeStill, templeSystem } from './temple';

// Horde movement: every mob walks toward its nearest player, then soft collision moves it out
// of any neighbour closer than the separation radius (resolving overlap in position holds up
// however hard the crowd presses in). A mob with a neighbour right ahead waits instead of
// pressing on, so a jammed crowd stands still rather than churning. Neighbours come from a
// spatial hash, so a step is O(n). Mobs left far behind respawn on a ring around the player,
// and in later chapters so do those he keeps off his screen (outrun).

/** A neighbour counts as ahead within 50 degrees of the way to the target (cos, per mille). */
const AHEAD_COS = 640;
/** Most neighbours one mob looks at; a pile denser than this ignores the rest. */
const MAX_NEAR = 64;
const near = new Int32Array(MAX_NEAR);
/** Share of an overlap a mob removes on its side, as a fraction. */
const STIFF_NUM = 2;
const STIFF_DEN = 5;

export interface MoveParams {
  speed: number;
  /** Mob i's own speed, when the crowd is mixed (else `speed` for all). */
  speedOf?: (i: number) => number;
  stopDist: number;
  /** Mob i's own stop distance (else `stopDist`). */
  stopOf?: (i: number) => number;
  /** Mob i neither walks nor is pushed this tick (an emerger under the ground). */
  still?: (i: number) => boolean;
  /** Mob i shoves through the crowd: it neither waits behind nor makes way for a neighbour (a tomb beast). */
  heavy?: (i: number) => boolean;
  /** 0 turns separation off. */
  sep: number;
  queue: boolean;
}

/** Whether the run is played on a landscape screen (RunConfig.wide). */
export const wideRun = (s: SimState): boolean => s.config.wide === true;

/** Whether (x, y) is on p's screen (VIEW, or VIEW_WIDE on a landscape run). */
export function inView(s: SimState, p: Player, x: number, y: number): boolean {
  const v = wideRun(s) ? VIEW_WIDE : VIEW;
  return Math.abs(x - p.x) <= v.halfW && Math.abs(y - p.y) <= v.halfH;
}

/** A big one's walking speed: `speed` once a living hero sees it, else ELITE.enterSpeed to come into sight. */
export function walkSpeed(s: SimState, b: Body, speed: number): number {
  return s.players.some((p) => !p.dead && inView(s, p, b.x, b.y)) ? speed : ELITE.enterSpeed;
}

/** The player nearest to (x, y); the first one on a tie. */
export function nearestPlayer(players: readonly Player[], x: number, y: number): Player {
  let best = players[0];
  let bestD = dist2(best.x - x, best.y - y);
  for (let i = 1; i < players.length; i++) {
    const d = dist2(players[i].x - x, players[i].y - y);
    if (d < bestD) {
      bestD = d;
      best = players[i];
    }
  }
  return best;
}

export function stepHorde(mobs: Body[], players: readonly Player[], p: MoveParams, grid?: SpatialGrid): void {
  const separate = p.sep > 0 && mobs.length > 1;
  if (separate) (grid ??= new SpatialGrid(p.sep)).build(mobs);
  const sep2 = p.sep * p.sep;
  for (let i = 0; i < mobs.length; i++) {
    const m = mobs[i];
    m.px = m.x;
    m.py = m.y;
    if (p.still?.(i)) continue;
    const t = nearestPlayer(players, m.x, m.y);
    const dx = t.x - m.x;
    const dy = t.y - m.y;
    const d = dist(dx, dy);
    const heavy = p.heavy?.(i) === true;
    if (d > (p.stopOf ? p.stopOf(i) : p.stopDist) && !(p.queue && separate && !heavy && blocked(mobs, i, dx, dy, d, p.sep, grid!))) {
      const v = p.speedOf ? p.speedOf(i) : p.speed;
      m.x += Math.trunc((dx * v) / d);
      m.y += Math.trunc((dy * v) / d);
    }
    const n = separate && !heavy ? grid!.near(m.x, m.y, near) : 0;
    for (let k = 0; k < n; k++) {
      const j = near[k];
      if (j === i) continue;
      const ox = m.x - mobs[j].x;
      const oy = m.y - mobs[j].y;
      const od2 = ox * ox + oy * oy;
      if (od2 >= sep2) continue;
      const od = isqrt(od2);
      const push = Math.trunc(((p.sep - od) * STIFF_NUM) / STIFF_DEN);
      if (od > 0) {
        m.x += Math.trunc((ox * push) / od);
        m.y += Math.trunc((oy * push) / od);
      } else {
        // exactly stacked mobs split along a fixed axis
        m.x += i < j ? -push : push;
      }
    }
  }
}

/** True if a neighbour within the separation radius lies ahead of mob i along (dx, dy) / d. */
function blocked(mobs: Body[], i: number, dx: number, dy: number, d: number, r: number, grid: SpatialGrid): boolean {
  const m = mobs[i];
  const n = grid.near(m.x, m.y, near);
  const r2 = r * r;
  for (let k = 0; k < n; k++) {
    const j = near[k];
    if (j === i) continue;
    const ox = mobs[j].x - m.x;
    const oy = mobs[j].y - m.y;
    const od2 = ox * ox + oy * oy;
    if (od2 === 0 || od2 >= r2) continue;
    if ((ox * dx + oy * dy) * TRIG_ONE > AHEAD_COS * isqrt(od2) * d) return true;
  }
  return false;
}

/**
 * Puts `b`, mob `n` of a horde coming in `packs` packs, by its pack: pack k's centre midway on
 * the ring between `min` and `max` around (cx, cy) at angle `a0` plus k packs' even share of the
 * turn, and `b` within `spread` of that centre.
 */
export function packPoint(
  rand: Prng, cx: number, cy: number, b: Body, n: number, a0: number, packs: number, min: number, max: number, spread: number,
): void {
  const a = (a0 + Math.trunc(((n % packs) * 65536) / packs)) & 65535;
  const r = (min + max) >> 1;
  teleport(b, cx + Math.trunc((cosB(a) * r) / TRIG_ONE) + rand.range(-spread, spread), cy + Math.trunc((sinB(a) * r) / TRIG_ONE) + rand.range(-spread, spread));
}

/** Puts `b` on a random point of the ring between `min` and `max` around (cx, cy). */
export function ringPoint(rand: Prng, cx: number, cy: number, b: Body, min = HORDE.ringMin, max = HORDE.ringMax): void {
  const a = rand.int(65536);
  const r = rand.range(min, max);
  teleport(b, cx + Math.trunc((cosB(a) * r) / TRIG_ONE), cy + Math.trunc((sinB(a) * r) / TRIG_ONE));
}

/**
 * Puts `b` at a random point just off the screen around (cx, cy): the respawn ring outside the
 * phone view (ringPoint), or on a landscape run past WIDE_RING's box.
 */
export function spawnPoint(s: SimState, cx: number, cy: number, b: Body): void {
  if (arenaRun(s.config)) return gatePoint(s, b);
  if (!wideRun(s)) return ringPoint(s.ai, cx, cy, b);
  const a = s.ai.int(65536);
  const c = cosB(a);
  const sn = sinB(a);
  const r = wideEdge(c, sn) + s.ai.range(0, WIDE_RING.depth);
  teleport(b, cx + Math.trunc((c * r) / TRIG_ONE), cy + Math.trunc((sn * r) / TRIG_ONE));
}

/**
 * Puts mob `m` on the respawn ring around player `p` (ringPoint); while he runs, on the half
 * of it ahead of him (HORDE.aheadArc either side of his heading), so the horde he leaves
 * behind comes back in his way and running off is no escape. `close`: just off a phone's screen
 * that way instead (WAVES.openingBack). `wide`: a landscape run's boxes (WIDE_RING) instead.
 */
export function respawnPoint(rand: Prng, p: Player, m: Body, close = false, wide = false): void {
  const a = p.moving ? (p.moveBrad + rand.range(-HORDE.aheadArc, HORDE.aheadArc)) & 65535 : rand.int(65536);
  const c = cosB(a);
  const sn = sinB(a);
  let r: number;
  if (wide && close) r = boxEdge(c, sn, WIDE_RING.backW, WIDE_RING.backH) + rand.range(0, WAVES.openingBackDepth);
  else if (wide) r = wideEdge(c, sn) + rand.range(0, WIDE_RING.depth);
  else if (close) r = boxEdge(c, sn, WAVES.openingBackW, WAVES.openingBackH) + rand.range(0, WAVES.openingBackDepth);
  else r = rand.range(HORDE.ringMin, HORDE.ringMax);
  teleport(m, p.x + Math.trunc((c * r) / TRIG_ONE), p.y + Math.trunc((sn * r) / TRIG_ONE));
}

/** Mob `m` comes back around player `p` (respawnPoint), or in an arena through a gate. */
export function comeBack(s: SimState, p: Player, m: Body, close = false): void {
  if (arenaRun(s.config)) gatePoint(s, m);
  else respawnPoint(s.ai, p, m, close, wideRun(s));
}

/**
 * Where a landscape run's horde comes in along (c, sn) / TRIG_ONE: past WIDE_RING's box, and no
 * nearer than a portrait run's ring (HORDE.ringMin), so above and below the hero, where a
 * landscape screen ends sooner, mobs come from as far off as on a phone.
 */
function wideEdge(c: number, sn: number): number {
  return Math.max(HORDE.ringMin, boxEdge(c, sn, WIDE_RING.halfW, WIDE_RING.halfH));
}

/** How far from the hero the edge of a box of half size (w, h) around him lies along (c, sn) / TRIG_ONE. */
function boxEdge(c: number, sn: number, w: number, h: number): number {
  const side = c === 0 ? h : Math.trunc((w * TRIG_ONE) / Math.abs(c));
  const end = sn === 0 ? w : Math.trunc((h * TRIG_ONE) / Math.abs(sn));
  return Math.min(side, end);
}

/** Mobs inside a pinning field (the Mountain Palm's print) stay where they were. */
function pin(s: SimState): void {
  for (const f of s.fields) {
    if (!f.pin) continue;
    const r2 = f.radius * f.radius;
    for (const m of s.mobs) {
      if (dist2(m.px - f.x, m.py - f.y) < r2) {
        m.x = m.px;
        m.y = m.py;
      }
    }
  }
}

/** Stunned mobs (the Stunning Bell) stay where they were; the timers run down, the howl's too. */
function stunned(s: SimState): void {
  for (const m of s.mobs) {
    if (m.haste > 0) m.haste--;
    if (m.stun <= 0) continue;
    m.stun--;
    m.x = m.px;
    m.y = m.py;
  }
}

/** Whether mob `m` holds its ground this tick (underground, planted, staring, frozen...): the horde step leaves it where it is, and so do pushes like Wrath's. */
export function mobStill(m: Mob): boolean {
  return underground(m) || templeStill(m) || bogStill(m) || frozen(m) || marketStill(m) || peakStill(m);
}

/**
 * The horde step (each kind at its own speed, shooters, casters and night crows stopping at
 * their range, those under the ground staying put, tomb beasts and eye pillars shoving through), the
 * temple, marsh, snow, market and peak mobs' own steps (systems/temple.ts, bog.ts, frost.ts, market.ts, peak.ts), then mobs left far behind come back around their player
 * (ahead of him while he runs, respawnPoint), and from chapter PACE.from those outrun too.
 */
export function hordeSystem(s: SimState, grid: SpatialGrid, events: SimEvent[]): void {
  const c = s.config;
  const speedOf = (i: number) => mutatorSpeed(mobSpeed(s.mobs[i]), c.mutator);
  const stopOf = (i: number) => stopDist(s.mobs[i]);
  const still = (i: number) => mobStill(s.mobs[i]);
  const heavy = (i: number) => s.mobs[i].kind === 'beast' || s.mobs[i].kind === 'eyepillar';
  stepHorde(s.mobs, s.players, { speed: HORDE.speed, speedOf, stopDist: HORDE.stopDist, stopOf, still, heavy, sep: grid.cell, queue: c.queue }, grid);
  templeSystem(s, events);
  bogSystem(s, events);
  frostSystem(s, events);
  marketSystem(s, events);
  peakSystem(s, events);
  pin(s);
  stunned(s);
  // walls keep every mob near: nothing is left behind or outrun
  if (arenaRun(c)) return;
  const far = HORDE.respawnDist * HORDE.respawnDist;
  const lagging = c.chapter >= PACE.from;
  let back = lagging && s.tick % PACE.lagEvery === 0;
  for (const m of s.mobs) {
    // a rat runs its course and is gone, a peddler gets away or not
    if (underground(m) || m.kind === 'rat' || m.kind === 'peddler') continue;
    const t = nearestPlayer(s.players, m.x, m.y);
    if (dist2(m.x - t.x, m.y - t.y) > far) {
      comeBack(s, t, m);
      cameBack(s, t, m);
      m.lag = 0;
    } else if (lagging && outrun(s, m, t, back)) back = false;
  }
}

/** How near mob `m` walks to its hero: shooters, casters, night crows and soul hooks stop at their range. */
function stopDist(m: Mob): number {
  if (m.kind === 'crow') return TEMPLE.crow.stopDist;
  if (m.kind === 'hook') return PEAK.hook.stopDist;
  return m.kind === 'shooter' ? SHOOTER.stopDist : m.kind === 'caster' ? CASTER.stopDist : HORDE.stopDist;
}

/**
 * Counts the ticks mob `m` stays off every living hero's screen; after PACE.lagTicks, if it came
 * less than PACE.lagGain nearer to `t` (its nearest) all that time, it comes back ahead of him
 * once `back` allows (true when it did). A mob walking up to a hero who stands gains its speed's
 * worth and is left alone, and so is one standing at its range (a caster's lies just off a
 * phone's screen).
 */
function outrun(s: SimState, m: Mob, t: Player, back: boolean): boolean {
  const gap = s.players.some((p) => !p.dead && inView(s, p, m.x, m.y)) ? 0 : dist(m.x - t.x, m.y - t.y);
  if (gap <= stopDist(m) + PACE.lagGain) {
    m.lag = 0;
    return false;
  }
  if (m.lag === 0) m.gap = gap;
  if (m.lag < PACE.lagTicks && ++m.lag < PACE.lagTicks) return false;
  if (gap <= m.gap - PACE.lagGain) {
    m.lag = 0;
    return false;
  }
  if (!back) return false;
  comeBack(s, t, m);
  cameBack(s, t, m);
  m.lag = 0;
  return true;
}
