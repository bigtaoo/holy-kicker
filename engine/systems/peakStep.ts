// The Demon Peak's per-tick mob step (the mobs and their rules: peak.ts): drums beat, eye pillars
// sweep their beam, soul hooks aim and pull. Kept apart from peak.ts, which the horde step and
// combat read for stillness, since this step hurts heroes through players.ts.
import { CLEAR, clearOf } from '../obstacles';
import { keepIn, walledRun } from '../walls';
import { PEAK } from '../config';
import type { SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { atan2B, BRAD_FULL, BRAD_HALF, cosB, sinB, TRIG_ONE } from '../math/trig';
import { type Mob, type SimState, underground } from '../state';
import { inView, nearestPlayer } from './horde';
import { drumTimer, hookTimer } from './peak';
import { hurtPlayer, mobHurt } from './players';

/** The Demon Peak mobs' own steps, after the horde's. */
export function peakSystem(s: SimState, events: SimEvent[]): void {
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    if (m.kind === 'drum') stepDrum(s, m, events);
    else if (m.kind === 'eyepillar') stepPillar(s, m, events);
    else if (m.kind === 'hook') stepHook(s, m, events);
  }
}

/** Counts down with a hero in range (not while stunned); on the beat the mobs around run fast. */
function stepDrum(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = PEAK.drum;
  const p = nearestPlayer(s.players, m.x, m.y);
  if (m.stun > 0 || p.dead || dist2(p.x - m.x, p.y - m.y) > k.range * k.range) return;
  if (m.t <= 0) m.t = drumTimer(s);
  if (--m.t > 0) return;
  m.t = drumTimer(s);
  const r2 = k.radius * k.radius;
  for (const o of s.mobs) if (!underground(o) && dist2(o.x - m.x, o.y - m.y) < r2) o.haste = Math.max(o.haste, k.haste);
  events.push({ type: 'drum', x: m.x, y: m.y, radius: k.radius });
}

/** Walks in until a hero is near, then stands, its beam starting turned away from him and sweeping round. */
function stepPillar(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = PEAK.eyepillar;
  if (m.t !== 1) {
    const p = nearestPlayer(s.players, m.x, m.y);
    if (p.dead || dist2(p.x - m.x, p.y - m.y) > k.plant * k.plant) return;
    m.t = 1;
    m.vx = (atan2B(p.y - m.y, p.x - m.x) + BRAD_HALF) & (BRAD_FULL - 1);
    m.vy = s.ai.int(2) === 0 ? 1 : -1;
    return;
  }
  if (m.stun > 0) return;
  m.vx = (m.vx + m.vy * Math.trunc(BRAD_FULL / k.turn)) & (BRAD_FULL - 1);
  const c = cosB(m.vx);
  const sn = sinB(m.vx);
  for (const p of s.players) {
    if (p.dead) continue;
    const rx = p.x - m.x;
    const ry = p.y - m.y;
    const along = Math.trunc((rx * c + ry * sn) / TRIG_ONE);
    if (along < 0 || along > k.length || Math.abs(rx * sn - ry * c) > k.width * TRIG_ONE) continue;
    hurtPlayer(s, events, p.owner, Math.trunc((mobHurt(s) * k.hurtPercent) / 100), 'zone', m.x, m.y);
  }
}

/** Counts down with a hero in range and on screen; with `warn` left it fixes its line on him, then throws (and pulls a hero it caught). */
function stepHook(s: SimState, m: Mob, events: SimEvent[]): void {
  const k = PEAK.hook;
  const p = nearestPlayer(s.players, m.x, m.y);
  if (m.t < 0) {
    const d = dist(m.x - p.x, m.y - p.y);
    if (p.dead || m.stun > 0 || d <= k.near) m.t = hookTimer(s);
    else {
      const step = Math.min(k.pull, d - k.near);
      p.x += Math.trunc(((m.x - p.x) * step) / d);
      p.y += Math.trunc(((m.y - p.y) * step) / d);
      clearOf(s, p, CLEAR.hero);
      if (walledRun(s.config)) keepIn(s.config, p);
      if (++m.t === 0) m.t = hookTimer(s);
    }
    return;
  }
  if (m.t === 0) m.t = hookTimer(s);
  if (m.stun > 0) return;
  if (m.t > k.warn) {
    const d = dist(p.x - m.x, p.y - m.y);
    // it starts staring only once it stands on his screen, so he sees the line coming
    if (p.dead || d > k.range || !inView(s, p, m.x, m.y) || --m.t > k.warn) return;
    m.vx = Math.trunc(((p.x - m.x) * TRIG_ONE) / (d || 1));
    m.vy = Math.trunc(((p.y - m.y) * TRIG_ONE) / (d || 1));
    events.push({ type: 'hookWarn', x: m.x, y: m.y });
    return;
  }
  if (--m.t > 0) return;
  m.t = hookTimer(s);
  const rx = p.x - m.x;
  const ry = p.y - m.y;
  const along = Math.trunc((rx * m.vx + ry * m.vy) / TRIG_ONE);
  const off = Math.abs(rx * m.vy - ry * m.vx);
  // one hook pulls at a time, and only a hero open to a blow
  if (p.dead || p.hurtCd > 0 || along < 0 || along > k.range || off > k.width * TRIG_ONE ||
    s.mobs.some((o) => o.kind === 'hook' && o.hp > 0 && o.t < 0)) return;
  hurtPlayer(s, events, p.owner, mobHurt(s), 'mob', m.x, m.y);
  m.t = -k.pullTicks;
  events.push({ type: 'hooked', x: p.x, y: p.y });
}
