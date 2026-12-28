// The horde's tick: the shared walk (horde.ts), each map's own mob steps, pins and stuns, then
import { curseSpeed } from './curses';
// mobs left far behind or kept off screen come back around their hero. Kept apart from horde.ts,
// which the map systems use for walking and spawning, so it can call them without a cycle.
import { walledRun } from '../walls';
import { HORDE, PACE } from '../config';
import { endlessSpeed } from '../endless';
import type { SimEvent } from '../events';
import { SpatialGrid } from '../grid';
import { dist, dist2 } from '../math/fixed';
import { mutatorSpeed } from '../mutators';
import { gaitOf, waysOf } from '../obstacles';
import { type Player, type SimState, underground } from '../state';
import { bogSystem } from './bog';
import { frostSystem, mobSpeed } from './frost';
import { comeBack, inView, nearestPlayer, stepHorde, stopDist } from './horde';
import { cameBack } from './market';
import { marketSystem } from './marketStep';
import { peakSystem } from './peakStep';
import { lateSystem } from './late';
import { pushOut } from './running';
import { lateStill, mobStill } from './still';
import { templeSystem } from './temple';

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

/**
 * The horde step (each kind at its own speed, shooters, casters and night crows stopping at
 * their range, those under the ground staying put, tomb beasts and eye pillars shoving through), the
 * temple, marsh, snow, market, peak and late mobs' own steps (temple.ts, bog.ts, frost.ts, marketStep.ts,
 * peakStep.ts, late.ts), solid props in the way, then mobs left far behind come back around their player
 * (ahead of him while he runs, respawnPoint), and from chapter PACE.from those outrun too.
 */
export function hordeSystem(s: SimState, grid: SpatialGrid, events: SimEvent[]): void {
  const c = s.config;
  const pace = endlessSpeed(c, s.wave);
  const speedOf = (i: number) => curseSpeed(s, Math.trunc((mutatorSpeed(mobSpeed(s.mobs[i]), c.mutator) * pace) / 100));
  const stopOf = (i: number) => stopDist(s.mobs[i]);
  const still = (i: number) => mobStill(s.mobs[i]);
  const gait = (i: number) => gaitOf(s.mobs[i].kind);
  const heavy = (i: number) => s.mobs[i].kind === 'beast' || s.mobs[i].kind === 'eyepillar';
  stepHorde(s.mobs, s.players, { speed: HORDE.speed, speedOf, stopDist: HORDE.stopDist, stopOf, still, heavy, sep: grid.cell,
    queue: c.queue, way: waysOf(s), gait }, grid);
  templeSystem(s, events);
  bogSystem(s, events);
  frostSystem(s, events);
  marketSystem(s, events);
  peakSystem(s, events);
  lateSystem(s, events);
  pin(s);
  stunned(s);
  // ice pillars stand in the way (systems/props.ts)
  if (s.ground?.props.length) { for (const m of s.mobs) if (m.hp > 0) pushOut(s.ground.props, m); }
  // walls keep every mob near: nothing is left behind or outrun
  if (walledRun(c)) return;
  const far = HORDE.respawnDist * HORDE.respawnDist;
  const lagging = c.chapter >= PACE.from;
  let back = lagging && s.tick % PACE.lagEvery === 0;
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    // a rat runs its course and is gone, a peddler gets away or not, a late mob on its move keeps to it
    if (underground(m) || m.kind === 'rat' || m.kind === 'peddler' || lateStill(m)) continue;
    const t = nearestPlayer(s.players, m.x, m.y);
    if (dist2(m.x - t.x, m.y - t.y) > far) {
      comeBack(s, t, m);
      cameBack(s, t, i);
      m.lag = 0;
    } else if (lagging && outrun(s, i, t, back)) back = false;
  }
}

/**
 * Counts the ticks mob `i` stays off every living hero's screen; after PACE.lagTicks, if it came
 * less than PACE.lagGain nearer to `t` (its nearest) all that time, it comes back ahead of him
 * once `back` allows (true when it did). A mob walking up to a hero who stands gains its speed's
 * worth and is left alone, and so is one standing at its range (a caster's lies just off a
 * phone's screen).
 */
function outrun(s: SimState, i: number, t: Player, back: boolean): boolean {
  const m = s.mobs[i];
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
  cameBack(s, t, i);
  m.lag = 0;
  return true;
}
