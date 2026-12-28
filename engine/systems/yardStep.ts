// The yards' rules (their numbers, field and state: yard.ts): the horde's side turns, a wave
// ends on its kills, and in mode 'five' the doors open after every YARD.waves waves: the horde blows
// up, its gems fly in, and after a pause the hero enters the next yard. waveStep.ts runs them and
// starts the waves.
import { SETUP } from '../config';
import { endlessRun } from '../endless';
import type { SimEvent } from '../events';
import { newPlot } from '../obstacles';
import { teleport, underground, type SimState } from '../state';
import { hallWave, lateYard, ofYard, STAGE, stageHorde, type StageRun, yardWave } from '../stage';
import { ENTRANCE_SIDE, LATER_SIDES, YARD, YARD_SIDES, yardHalf, type Yard } from '../yard';
import { choosing } from './build';
import { castYard, coinGem, coinYard } from './coinYard';
import { leaveGems } from './combat';
import { curseHorde } from './curses';
import { dealPicks, doorTaken, enterSign, newStage, payHunt, setDoors } from './doorStep';
import { sweepGems } from './drops';
import { jarStep, layJars } from './jars';
import { spawnPoint } from './horde';
import { markYard } from './yardMark';

/** Ticks a rest topped up every tick lasts. */
const TOP_UP = 2;

/** Another side than `side`, picked at random. */
function otherSide(s: SimState, side: number): number {
  return (side + 1 + s.ai.int(YARD_SIDES.length - 1)) % YARD_SIDES.length;
}

/** The state of yard `n` as it opens: a side at random (never the one he has just entered by) and the next one. */
export function newYard(s: SimState, n: number): Yard {
  const stage = s.yard?.stage ?? newStage(s);
  const side = n > 1 ? otherSide(s, ENTRANCE_SIDE) : s.ai.int(YARD_SIDES.length);
  const y: Yard = { n, side, next: stage ? nextSide(s, n, side) : otherSide(s, side), sideT: YARD.sideTicks, pause: 0, quota: 0 };
  if (stage) y.stage = stage;
  if (endlessRun(s.config)) y.runs = Array.from({ length: s.config.players }, () => ({ x: 0, y: 0, t: 0 }));
  const plot = newPlot(s, n);
  if (plot) y.plot = plot;
  return y;
}

/** The side a stage's horde turns to after `side`: from yard 2 on never the wall the hero came in by, which has no gates. */
function nextSide(s: SimState, n: number, side: number): number {
  if (n === 1) return otherSide(s, side);
  const open = LATER_SIDES.filter((i) => i !== side);
  return open[s.ai.int(open.length)];
}

/**
 * The mobs wave `wave` keeps in a yard, `horde` being the chapter's own on it: a stage has a table of its own,
 * never more than YARD.fieldMax (nor does an endless yard), and fewer in its hall.
 */
export function yardHorde(s: SimState, wave: number, horde: number): number {
  const own = stageHorde(s.config)
    ? curseHorde(s, STAGE.horde.field[yardWave(Math.min(wave, STAGE.waves)) - 1])
    : Math.trunc((horde * YARD.hordePercent) / 100);
  if (!s.yard?.stage && !endlessRun(s.config)) return own;
  const held = Math.min(own, YARD.fieldMax);
  return hallWave(s.config, wave) ? Math.trunc((held * STAGE.hall.hordePercent) / 100) : held;
}

/** The kills that end wave `wave`, `horde` being the chapter's own horde on it. */
export function waveQuota(s: SimState, wave: number, horde: number): number {
  const wide = s.config.wide === true;
  if (stageHorde(s.config)) {
    const { late } = STAGE.horde;
    const own = s.config.chapter >= late.from ? ofYard(late.percent, wave) : 100;
    const kills = curseHorde(s, Math.trunc((ofYard(STAGE.horde.kills, wave) * own) / 100));
    return wide ? Math.trunc((kills * STAGE.horde.killsWide) / 100) : kills;
  }
  const kills = Math.trunc((horde * (wide ? YARD.killPercentWide : YARD.killPercent)) / 100);
  return s.yard?.stage ? Math.trunc((kills * STAGE.firstKills) / 100) : kills;
}

/** A yard's tick: 'fight' while the horde is on, 'wait' while its doors stand open, 'next' as the next yard's first wave is due. */
export function yardTick(s: SimState, y: Yard, events: SimEvent[]): 'fight' | 'wait' | 'next' {
  const st = y.stage;
  jarStep(s, events);
  if (st) {
    payHunt(s, st);
    dealPicks(s, st, events);
  }
  if (st?.entering) {
    if (st.hands.includes('stele') || choosing(s)) return 'wait';
    st.entering = false;
    return 'next';
  }
  if (st && y.pause > 0) {
    const door = doorTaken(s, st);
    // an elite left over stands stunned as long as the doors are open
    for (const e of s.elites) e.stun = Math.max(e.stun, TOP_UP);
    if (!door) return 'wait';
    st.doors = [];
    const from = st.sign;
    st.sign = door.sign === 'hall' ? null : door.sign;
    if (st.sign) st.taken.push(st.sign);
    events.push({ type: 'doorTaken', yard: y.n, sign: door.sign });
    enterYard(s, y.n + 1);
    castYard(s, st, from);
    markYard(s, st);
    enterSign(s, st);
    return st.entering ? 'wait' : 'next';
  }
  if (st && st.stillT > 0) stillGuard(s, st);
  if (y.pause > 0) {
    if (--y.pause > 0) return 'wait';
    enterYard(s, y.n + 1);
    return 'next';
  }
  if (--y.sideT <= 0) {
    y.side = y.next;
    y.next = y.stage ? nextSide(s, y.n, y.side) : otherSide(s, y.side);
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
  if (s.waveKills < y.quota && s.waveT < (stageHorde(s.config) ? STAGE.horde.gateTicks : YARD.gateTicks)) return false;
  if (s.config.yard === 'five' && s.wave % YARD.waves === 0) {
    openDoors(s, y, events);
    return false;
  }
  sweepGems(s);
  return true;
}

/** A first run's heroes who have not moved since they came in are not hurt yet; the first step ends it. */
function stillGuard(s: SimState, st: StageRun): void {
  st.stillT = s.players.some((p) => p.vx !== 0 || p.vy !== 0) ? 0 : st.stillT - 1;
  if (st.stillT > 0) { for (const p of s.players) p.hurtCd = Math.max(p.hurtCd, TOP_UP); }
}

/**
 * The doors open: every mob blows up and leaves its gem, all gems fly in, and the elites, which
 * stay, stand stunned until the hero has moved on. No kills of his: they count for nothing.
 */
function openDoors(s: SimState, y: Yard, events: SimEvent[]): void {
  y.pause = YARD.pauseTicks;
  delete y.set;
  events.push({ type: 'yardOpen', yard: y.n });
  burstHorde(s, events);
  for (const e of s.elites) {
    e.phase = 'walk';
    e.t = 0;
    e.vx = 0;
    e.vy = 0;
    e.stun = Math.max(e.stun, YARD.pauseTicks);
  }
  if (y.stage) setDoors(s, y, y.stage, events);
}

/** Every mob on the field blows up and leaves its gem, and all gems fly in; what was in the air or on its way is gone. */
export function burstHorde(s: SimState, events: SimEvent[]): void {
  const p = s.players[0];
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (m.hp <= 0) continue;
    if (!underground(m)) {
      events.push({ type: 'mobDown', index: i, x: m.x, y: m.y, dx: m.x - p.x, dy: m.y - p.y });
      leaveGems(s, m, true);
      if (coinYard(s)) coinGem(s, m, m.x, m.y);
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
  // a mask's mark or a serpent's trail would strike heroes who stand at the open doors
  if (s.yard && s.ground && lateYard(s.config, s.yard)) s.ground.hazards.length = 0;
  sweepGems(s);
}

/** The heroes stand at the entrance of yard `n`, with nothing left of the fight behind them; the elites come after through a gate. */
function enterYard(s: SimState, n: number): void {
  s.yard = newYard(s, n);
  layJars(s);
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
  const st = s.yard.stage;
  if (st && n === YARD.yards) {
    // the hall is its foe's: no elite follows him in, and one still hunted pays nothing any more
    s.elites.length = 0;
    st.hunt = null;
    st.foeT = STAGE.hall.foeTicks;
  }
  if (st) st.stillT = s.config.firstRun ? STAGE.stillTicks : 0;
  for (const e of s.elites) spawnPoint(s, 0, 0, e);
}
