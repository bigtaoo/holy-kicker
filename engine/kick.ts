import type { MobKind } from './config';
import { dist2, perTick, ticks, toFp } from './math/fixed';
import { BRAD_FULL } from './math/trig';
import type { SimEvent } from './events';
import type { Player } from './player';
import type { Body, SimState } from './state';
import { lit, SYNERGY } from './synergy';
import { SRC_KICK } from './tally';

// The Holy Kick (docs/kick.md): kills fill a charge (Player.charge); a full one lets the
// hero kick. Each monk kicks his own way (docs/content.md "Monks"), and his charge also fills his
// own way: the kicker kicks the nearest mob so hard that it flies off as a body that bowls through
// the horde, a mob it fells flying on in turn, and a crit kill fills him twice (Clean Strike); the
// fat monk bumps every mob around him out in a ring, and a kill near him fills him twice (Belly
// Bump); the novice flies through the horde himself, and running fills him too (Flying Kick). The
// rules are in systems/holyKick.ts and systems/kickMoves.ts.

export const KICK = {
  /** Kills that fill the charge (the kick's own kills do not count). */
  full: 40,
  /** A mob this far from the hero (centre to centre) can be kicked. */
  reach: toFp(320),
  /** A kicked body's speed and how far it flies before it drops. */
  speed: perTick(1600),
  range: toFp(1300),
  /** What a body touches as it flies: this far from its centre. */
  radius: toFp(75),
  /** Percent of a hit's damage (combat.ts damage) for each mob a body flies through. */
  damage: 300,
  /** Mobs one body flies through at most before it drops. */
  pierce: 8,
  /** Bodies in the air from one kick at most, the kicked one included (the chain's length). */
  bodies: 12,
  /** A felled mob flies on along its feller's line, turned by up to this either way. */
  spread: BRAD_FULL / 24,
  /** An elite or the boss stops a body: this percent of a hit, and an elite stands stunned this long. */
  bigDamage: 1500,
  stun: ticks(1),
  /** A body that meets an arena wall (or an elite or the boss) bursts: this percent to every mob this near. */
  burstDamage: 300,
  burstRadius: toFp(280),
};

/** The monks' own kicks and charge sources (systems/kickMoves.ts). */
export const MONK_KICK = {
  /** Clean Strike: a crit kill fills the kicker's charge this much. */
  critFill: 2,
  /**
   * His line kick leaves him untouchable this long, as the fat monk's ring and the novice's landing do: a
   * kick that only hurt left him the one monk with no breath in the horde (engine 64, docs/kick.md).
   * With a boss up, the body flies at the boss rather than straight on.
   */
  kickGuard: ticks(2),
  /** Belly Bump: a kill this near the fat monk fills his charge nearFill. */
  near: toFp(320),
  nearFill: 2,
  /** His kick: every mob this near (up to ringBodies, nearest first) flies straight out from him, ringRange and through ringPierce mobs. */
  ringReach: toFp(360),
  ringBodies: 12,
  ringRange: toFp(700),
  ringPierce: 4,
  /** And he stands untouchable this long after it (engine 64). */
  ringGuard: ticks(2),
  /** Flying Kick: every runStep of ground the running novice covers fills one point. */
  runStep: toFp(150),
  /**
   * His kick: he flies dashRange in dashTicks, untouchable (and dashGuard after); every mob within
   * dashRadius of him takes dashDamage percent of a hit (twice the line kick's: at KICK.damage his kick
   * dealt 2-5 % of his damage, engine 63) and is pushed dashPush aside. The guard is long because he
   * lands inside the horde: with 0.2 s, 41 % of the blows he took came in the 1.5 s after a landing
   * and the bot won chapter 1 casual 0/24 (1 s: 15/24; docs/kick.md "One kick per monk (engine 62)"; 1.5 s from
   * engine 64).
   */
  dashRange: toFp(900),
  dashTicks: ticks(0.4),
  dashGuard: ticks(1.5),
  dashRadius: toFp(110),
  dashDamage: 600,
  dashPush: toFp(240),
};

/**
 * A kicked mob in the air: its look (`kind`), velocity, travel left, the range and pierce its chain flies
 * with, and the target numbers it flew through.
 */
export interface Flyer extends Body {
  id: number;
  owner: number;
  kind: MobKind;
  vx: number;
  vy: number;
  travel: number;
  range: number;
  pierce: number;
  hit: number[];
}

/** The novice in his Flying Kick: velocity per tick, ticks left and the target numbers he struck. */
export interface Dash {
  vx: number;
  vy: number;
  left: number;
  hit: number[];
}

/**
 * p's charge fills by n points (a kill by combat.ts downMob, the novice's running), never by the kick's own
 * doing: the kick deals its blows credited to it (tally.ts creditTo), so a kill booked to the kick fills nothing.
 */
export function fillCharge(s: SimState, events: SimEvent[], p: Player, n = 1): void {
  if (s.credit === SRC_KICK) return;
  const full = kickFull(p);
  if (p.charge >= full) {
    // Kung Fu IV lit with the charge already past its new mark
    if (p.charge > full) {
      p.charge = full;
      events.push({ type: 'kickReady', owner: p.owner });
    }
    return;
  }
  p.charge = Math.min(full, p.charge + n);
  if (p.charge === full) events.push({ type: 'kickReady', owner: p.owner });
}

/** The charge p's Holy Kick is ready at: KICK.full, SYNERGY.kungfuFull with Kung Fu IV (synergy.ts). */
export function kickFull(p: Player): number {
  return lit(p, 'kungfu', 2) ? SYNERGY.kungfuFull : KICK.full;
}

/** True when p's Holy Kick is charged. */
export function kickReady(p: Player): boolean {
  return p.charge >= kickFull(p);
}

/**
 * What p's kill of a mob at (x, y) fills: a crit kill the kicker's MONK_KICK.critFill, a kill near the fat
 * monk MONK_KICK.nearFill, else one.
 */
export function killFill(p: Player, x: number, y: number, crit: boolean): number {
  if (p.monk === 'kicker') return crit ? MONK_KICK.critFill : 1;
  if (p.monk === 'fat') return dist2(x - p.x, y - p.y) <= MONK_KICK.near * MONK_KICK.near ? MONK_KICK.nearFill : 1;
  return 1;
}

/** The running novice's charge: one point for every MONK_KICK.runStep of ground covered (`step`, FP). */
export function runFill(s: SimState, events: SimEvent[], p: Player, step: number): void {
  if (p.monk !== 'novice') return;
  p.stride += step;
  while (p.stride >= MONK_KICK.runStep) {
    p.stride -= MONK_KICK.runStep;
    fillCharge(s, events, p);
  }
}
