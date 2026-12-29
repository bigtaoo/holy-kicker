import { HORDE, mapOf, MARKET } from '../config';
import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { BRAD_FULL, BRAD_QUARTER, cosB, sinB, TRIG_ONE } from '../math/trig';
import { walledRun } from '../walls';
import { teleport, type Mob, type Player, type SimState } from '../state';
import { dropGem } from './drops';
import { standing } from './ghost';
import { join, joinIndex } from './snow';
import { isBossWave, isMidBoss } from './waves';

// Chapter 4's ghost-market mobs (docs/enemies.md "Enemies"; tuning in MARKET). A Wuchang pair
// walks in chained together (`vx` the partner's index, -1 once it fell; `vy` 0 white, 1 black):
// the chain between them hurts, and felling one leaves the other raging. A paper umbrella flies
// straight on (`vx`, `vy` a tick, at its kind's speed), turning back at the edge of the hero's
// screen. The ghost peddler flees the hero (`t` ticks left before it is gone) and spills a pile
// of gems when it falls. Umbrellas and peddlers move on their own, not in the horde step; the
// per-tick steps live in marketStep.ts.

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
  if (c.waves === 0 || walledRun(c) || mapOf(c.chapter) !== 4 || wave < from || (wave - from) % every !== 0) return false;
  return !isBossWave(wave, c.waves) && !isMidBoss(wave, c.waves);
}

/**
 * Whether wave `wave` brings a Wuchang pair: on the ghost market from MARKET.pair.from, every few waves,
 * never with a boss nor in the arena.
 */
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
  const wi = joinIndex(s, 'wuchang', cx - ox, cy - oy);
  const bi = joinIndex(s, 'wuchang', cx + ox, cy + oy);
  chain(s, wi, bi);
  events?.push({ type: 'pair', x: cx, y: cy });
}

/** The Wuchang at `white` and `black` in s.mobs are a pair from now on. */
export function chain(s: SimState, white: number, black: number): void {
  const w = s.mobs[white];
  const b = s.mobs[black];
  w.vx = black;
  w.vy = 0;
  b.vx = white;
  b.vy = 1;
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
 * Mob `i` came back around hero `p` (horde.ts): an eye pillar walks in again, and a Wuchang's
 * partner comes along, just beyond it on the way out from him (so off his screen too).
 */
export function cameBack(s: SimState, p: Player, i: number): void {
  const m = s.mobs[i];
  if (m.kind === 'eyepillar') m.t = 0;
  const j = m.kind === 'wuchang' ? chainOf(s.mobs, i) : -1;
  if (j < 0) return;
  const dx = m.x - p.x;
  const dy = m.y - p.y;
  const d = dist(dx, dy);
  const gap = MARKET.pair.gap;
  if (d === 0) teleport(s.mobs[j], m.x + gap, m.y);
  else teleport(s.mobs[j], m.x + Math.trunc((dx * gap) / d), m.y + Math.trunc((dy * gap) / d));
}

/** Leaves Wuchang `m` raging, its partner gone. Exported for `marketStep.ts` (the import-cycle split). */
export function unlink(m: Mob, events: SimEvent[] | null): void {
  m.vx = -1;
  events?.push({ type: 'rage', x: m.x, y: m.y });
}
