// The yard prototype's rules (its numbers, field and state: yard.ts): the horde's side turns, a wave
// ends on its kills, and in mode 'five' the doors open after every YARD.waves waves: the horde blows
// up, its gems fly in, and after a pause the hero enters the next yard. waveStep.ts runs them and
// starts the waves.
import { SETUP } from '../config';
import type { SimEvent } from '../events';
import { teleport, underground, type SimState } from '../state';
import { YARD, YARD_SIDES, yardHalf, type Yard } from '../yard';
import { leaveGems } from './combat';
import { sweepGems } from './drops';
import { spawnPoint } from './horde';

/** The side the hero enters a yard by (YARD_SIDES 'bottom'). */
const ENTRANCE_SIDE = YARD_SIDES.indexOf('bottom');

/** Another side than `side`, picked at random. */
function otherSide(s: SimState, side: number): number {
  return (side + 1 + s.ai.int(YARD_SIDES.length - 1)) % YARD_SIDES.length;
}

/** The state of yard `n` as it opens: a side at random (never the one he has just entered by) and the next one. */
export function newYard(s: SimState, n: number): Yard {
  const side = n > 1 ? otherSide(s, ENTRANCE_SIDE) : s.ai.int(YARD_SIDES.length);
  return { n, side, next: otherSide(s, side), sideT: YARD.sideTicks, pause: 0, quota: 0 };
}

/** The mobs a wave of `horde` keeps in a yard. */
export function hordeOf(horde: number): number {
  return Math.trunc((horde * YARD.hordePercent) / 100);
}

/** The kills that end a wave of `horde`. */
export function waveQuota(horde: number, wide: boolean): number {
  return Math.trunc((horde * (wide ? YARD.killPercentWide : YARD.killPercent)) / 100);
}

/** A yard's tick: 'fight' while the horde is on, 'wait' while its doors stand open, 'next' as the next yard's first wave is due. */
export function yardTick(s: SimState, y: Yard, events: SimEvent[]): 'fight' | 'wait' | 'next' {
  if (y.pause > 0) {
    if (--y.pause > 0) return 'wait';
    enterYard(s, y.n + 1);
    return 'next';
  }
  if (--y.sideT <= 0) {
    y.side = y.next;
    y.next = otherSide(s, y.side);
    y.sideT = YARD.sideTicks;
    events.push({ type: 'yardSide', side: y.side });
  }
  return 'fight';
}

/**
 * Whether the next wave starts now: the wave's kills are done or its time is up. After a yard's
 * last wave the doors open instead, and it starts in the next yard.
 */
export function yardOver(s: SimState, y: Yard, events: SimEvent[]): boolean {
  if (s.waveKills < y.quota && s.waveT < YARD.gateTicks) return false;
  if (s.config.yard === 'five' && s.wave % YARD.waves === 0) {
    openDoors(s, y, events);
    return false;
  }
  sweepGems(s);
  return true;
}

/**
 * The doors open: every mob blows up and leaves its gem, all gems fly in, and the elites, which
 * stay, stand stunned until the hero has moved on. No kills of his: they count for nothing.
 */
function openDoors(s: SimState, y: Yard, events: SimEvent[]): void {
  y.pause = YARD.pauseTicks;
  events.push({ type: 'yardOpen', yard: y.n });
  const p = s.players[0];
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (m.hp <= 0) continue;
    if (!underground(m)) {
      events.push({ type: 'mobDown', index: i, x: m.x, y: m.y, dx: m.x - p.x, dy: m.y - p.y });
      leaveGems(s, m, true);
    }
    // it rests until the next yard's first wave, like the mobs a boss fight thins out
    m.hp = 0;
    m.ate = 0;
    m.stun = 0;
    m.haste = 0;
  }
  s.spawns.length = 0;
  s.bullets.length = 0;
  s.zones.length = 0;
  sweepGems(s);
  for (const e of s.elites) {
    e.phase = 'walk';
    e.t = 0;
    e.vx = 0;
    e.vy = 0;
    e.stun = Math.max(e.stun, YARD.pauseTicks);
  }
}

/** The heroes stand at the entrance of yard `n`, with nothing left of the fight behind them; the elites come after through a gate. */
function enterYard(s: SimState, n: number): void {
  s.yard = newYard(s, n);
  const { h } = yardHalf(s.config.wide === true);
  s.players.forEach((p, i) => {
    teleport(p, i * SETUP.heroGap, h - YARD.entrance);
    p.vx = 0;
    p.vy = 0;
    delete p.dash;
    p.hurtCd = Math.max(p.hurtCd, YARD.enterGuard);
  });
  // what the heroes threw or left standing stays in the old yard; what circles them comes along
  for (const list of [s.balls, s.flyers, s.fields, s.palms, s.cymbals, s.darts, s.talismans, s.bombs, s.knives, s.rings, s.lotuses,
    s.lanterns, s.dummies])
    list.length = 0;
  for (const e of s.elites) spawnPoint(s, 0, 0, e);
}
