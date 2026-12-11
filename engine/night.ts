import { dist, perTick, ticks, toFp } from './math/fixed';
import { degToBrad, TRIG_ONE } from './math/trig';

// The night bosses (engine 61, docs/enemies.md "Night bosses"): four bosses of their own for the
// mid-boss waves of acts 2 to 4, each with one attack to read and a moment after it when it is
// open. The Soul-Eating Bell (map 1) tolls a ring around itself and drops on the hero; the Old
// Softshell (map 2) spins along lanes in its shell and lies flipped after; the Snow Ogre (map 3)
// raises ice pillars and then blows a gale that only their lee is safe from; the Shadow
// Puppeteer (map 4) hides among puppets of himself and leashes the hero; the Stone Fiend (map 5,
// engine 66) stamps a crack through the ground at the hero and throws rocks. Their steps live in
// systems/bell.ts, turtle.ts, ogre.ts, puppeteer.ts and golem.ts (shared parts in systems/nightBoss.ts);
// which wave of which chapter brings which is NIGHT_SLOTS. Pure tuning and geometry here.

export type NightKind = 'bell' | 'turtle' | 'ogre' | 'puppeteer' | 'golem';

export const NIGHT_KINDS: readonly NightKind[] = ['bell', 'turtle', 'ogre', 'puppeteer', 'golem'];

/** What a night boss is doing beyond walking: the attack it winds up, strikes with or holds. */
export type NightMove = 'toll' | 'drop' | 'spin' | 'breath' | 'ice' | 'gale' | 'play' | 'leash' | 'quake' | 'rocks';

/**
 * The Soul-Eating Bell: hops after the hero to `stopDist`; in turn it tolls (after `toll`, every
 * hero between `inner` and `outer` of it is hurt, and the horde there too: safe right under
 * the bell or far away) or lifts and drops on the spot the hero stood on (`lift`, a circle of
 * `dropRadius`), then stands stuck for `stuck`, taking weakPct percent damage.
 */
export const BELL = {
  hp: 2600,
  /** It hops: moving `hopMove` ticks of every `hop` at `speed`. */
  speed: perTick(240),
  hop: ticks(0.8),
  hopMove: ticks(0.4),
  stopDist: toFp(360),
  range: toFp(1000),
  cooldown: ticks(2.6),
  toll: ticks(1.0),
  inner: toFp(200),
  outer: toFp(1100),
  lift: ticks(0.8),
  dropRadius: toFp(220),
  stuck: ticks(1.5),
  recover: ticks(0.7),
  weakPct: 150,
  /** Share of a horde mob's health a toll or a drop takes. */
  mobPercent: 60,
};

/**
 * The Old Softshell: crawls after the hero; in turn it breathes a fan of `breath` slow bubbles
 * or withdraws into its shell (`withdraw`, untouchable from then on) and spins `legs` times
 * along a lane: each leg locks onto the hero's way for `aim` (the lane shows), then rolls `roll`
 * ticks at `spinSpeed`, hurting a hero within `radius` and throwing the horde aside. Then it
 * lies flipped for `flipped`, taking weakPct percent damage.
 */
export const TURTLE = {
  hp: 2100,
  speed: perTick(140),
  stopDist: toFp(160),
  range: toFp(1100),
  cooldown: ticks(2.8),
  breathWindup: ticks(0.6),
  breath: 5,
  breathStep: degToBrad(14),
  breathSpeed: perTick(260),
  withdraw: ticks(0.8),
  legs: 2,
  aim: ticks(0.4),
  roll: ticks(0.75),
  spinSpeed: perTick(1300),
  radius: toFp(120),
  flipped: ticks(2.0),
  recover: ticks(0.6),
  weakPct: 200,
  mobPercent: 60,
  /** How far a mob the rolling shell hits is thrown aside, beyond its radius. */
  throw: toFp(60),
};

/**
 * The Snow Ogre: keeps `stopDist` from the hero; in turn it raises `pillars` ice pillars
 * `near`..`far` around him (each marked for `warn`, then solid, hurting a hero it comes up
 * under; at most maxPillars, the oldest breaking first, each standing `life`) or winds up a gale
 * (`gale`): a band `half` either side of its way to the hero, `length` long, hurting every hero in
 * it outside the lee of a pillar and pushing the horde along. Then it stands winded for
 * `winded`, taking weakPct percent damage.
 */
export const OGRE = {
  hp: 2800,
  speed: perTick(150),
  stopDist: toFp(420),
  range: toFp(1100),
  cooldown: ticks(2.4),
  iceWindup: ticks(0.6),
  pillars: 3,
  near: toFp(260),
  far: toFp(380),
  warn: ticks(0.5),
  radius: toFp(70),
  maxPillars: 6,
  life: ticks(18),
  gale: ticks(1.4),
  half: toFp(450),
  length: toFp(1600),
  /** The lee of a pillar: behind it along the wind, within its radius and this much. */
  leeMargin: toFp(30),
  push: toFp(240),
  winded: ticks(1.5),
  recover: ticks(0.6),
  weakPct: 150,
  mobPercent: 30,
};

/**
 * The Shadow Puppeteer: keeps `keep` from the hero, stepping sideways; in turn he plays (after
 * `play`, up to `puppets` puppets of himself stand up around him, all of them shuffle for
 * `shuffle`, then each throws a fan, the puppets' smaller and weaker) or leashes the hero (after
 * `leashWindup`, for `leash` no hero gets further than `leashDist` from him; `cuts` hits on him
 * break it). While a puppet stands the relic does not lock onto him.
 */
export const PUPPETEER = {
  hp: 1900,
  speed: perTick(170),
  side: perTick(110),
  keep: toFp(380),
  slack: toFp(60),
  range: toFp(1100),
  cooldown: ticks(2.6),
  play: ticks(1.0),
  puppets: 3,
  spread: toFp(240),
  shuffle: ticks(1.0),
  fan: 5,
  puppetFan: 3,
  leashWindup: ticks(0.6),
  leash: ticks(4),
  leashDist: toFp(600),
  cuts: 3,
  recover: ticks(0.6),
};

/**
 * The Stone Fiend: lumbers after the hero to `stopDist`; in turn it stamps (after `quakeWindup` a
 * crack runs from it through the hero: `quakes` circles of quakeRadius quakeStep apart, the first
 * `quakeFirst` out, each going off `stagger` after the one before, NIGHT_HURT.quake; it then stands
 * stuck for `stuck`, taking weakPct percent damage, while the crack still runs) or throws (after
 * `rockWindup`, a fan of `rocks` slow rocks `rockStep` apart at rockSpeed).
 */
export const GOLEM = {
  hp: 2700,
  speed: perTick(120),
  stopDist: toFp(300),
  range: toFp(1100),
  cooldown: ticks(2.6),
  quakeWindup: ticks(0.8),
  quakes: 8,
  quakeFirst: toFp(160),
  quakeStep: toFp(160),
  quakeRadius: toFp(125),
  stagger: 3,
  stuck: ticks(1.6),
  rockWindup: ticks(0.6),
  rocks: 7,
  rockStep: degToBrad(15),
  rockSpeed: perTick(250),
  recover: ticks(0.6),
  weakPct: 150,
};

/** Each night boss's table. */
export const NIGHT_TABLES = { bell: BELL, turtle: TURTLE, ogre: OGRE, puppeteer: PUPPETEER, golem: GOLEM } as const;

/** What the night bosses' attacks hurt a hero for (before the chapter's scaling). */
export const NIGHT_HURT = {
  toll: 16,
  drop: 22,
  shell: 20,
  gale: 18,
  /** An ice pillar coming up under the hero. */
  ice: 8,
  /** A puppet's bullet. */
  puppet: 4,
  /** One circle of the Stone Fiend's crack. */
  quake: 18,
};

/** Which mid-boss a wave brings: a night boss, or null for the previous chapter's boss empowered (as before engine 61). */
type Slot = NightKind | null;

/**
 * The mid-bosses of chapters 6 to 20, [wave 20, wave 35] (docs/enemies.md "Night bosses"):
 * each act meets every night boss, the old empowered bosses keep the other slots; map 5's
 * chapters bring its own, the Stone Fiend (engine 66; before, one of the others).
 */
export const NIGHT_SLOTS: readonly (readonly [Slot, Slot])[] = [
  [null, 'bell'],
  [null, 'turtle'],
  [null, 'ogre'],
  [null, 'puppeteer'],
  [null, 'golem'],
  ['turtle', 'bell'],
  ['bell', 'turtle'],
  ['turtle', 'ogre'],
  ['ogre', 'puppeteer'],
  ['puppeteer', 'golem'],
  ['bell', null],
  ['turtle', null],
  ['ogre', null],
  ['puppeteer', null],
  ['golem', null],
];

/** The first chapter of NIGHT_SLOTS. */
export const NIGHT_FROM = 6;

/** The night boss on mid-boss wave `wave` of chapter `chapter`, or null for the old one. */
export function nightSlot(chapter: number, wave: number, midBosses: readonly number[]): NightKind | null {
  const row = NIGHT_SLOTS[chapter - NIGHT_FROM];
  const k = midBosses.indexOf(wave);
  return row && k >= 0 && k < row.length ? row[k] : null;
}

export function isNight(kind: string): kind is NightKind {
  return (NIGHT_KINDS as readonly string[]).includes(kind);
}

/** Whether (x, y) is in the ring a toll from (bx, by) hurts. */
export function inToll(bx: number, by: number, x: number, y: number): boolean {
  const d = dist(x - bx, y - by);
  return d > BELL.inner && d < BELL.outer;
}

/**
 * Where (x, y) stands against a band from (ox, oy) along (dx, dy) (a unit vector in TRIG_ONE):
 * `along` it and `across` it (unsigned), FP.
 */
export function bandAt(ox: number, oy: number, dx: number, dy: number, x: number, y: number): { along: number; across: number } {
  const rx = x - ox;
  const ry = y - oy;
  return { along: Math.trunc((rx * dx + ry * dy) / TRIG_ONE), across: Math.abs(Math.trunc((ry * dx - rx * dy) / TRIG_ONE)) };
}

/** Whether (x, y) is in a gale band from (ox, oy) along (dx, dy). */
export function inGale(ox: number, oy: number, dx: number, dy: number, x: number, y: number): boolean {
  const b = bandAt(ox, oy, dx, dy, x, y);
  return b.along >= 0 && b.along <= OGRE.length && b.across <= OGRE.half;
}

/** Whether (x, y) is in the lee of a pillar of `radius` at (px, py) from a wind along (dx, dy). */
export function inLee(px: number, py: number, radius: number, dx: number, dy: number, x: number, y: number): boolean {
  const b = bandAt(px, py, dx, dy, x, y);
  return b.along > 0 && b.across < radius + OGRE.leeMargin;
}

/** How far (x, y) is from the segment (ax, ay)-(bx, by). */
export function segmentDistance(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  if (len2 === 0) return dist(x - ax, y - ay);
  // the projection, in parts of 1024 of the segment, clamped to it (kept below 2^53)
  const u = Math.max(0, Math.min(1024, Math.trunc(((x - ax) * vx + (y - ay) * vy) / Math.max(1, Math.trunc(len2 / 1024)))));
  return dist(x - (ax + Math.trunc((vx * u) / 1024)), y - (ay + Math.trunc((vy * u) / 1024)));
}
