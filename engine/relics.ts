import { perTick, ticks, toFp } from './math/fixed';

// The relics a run is played with (docs/content.md "Relics"): each one's levels, its awakened form and
// its own constants. Split out of content.ts, which re-exports it.

/** The relic a run is played with (docs/content.md "Relics"), chosen in the lobby. */
export type RelicId = 'ball' | 'staff' | 'fish' | 'beads' | 'bowl';
export const RELIC_IDS: readonly RelicId[] = ['ball', 'staff', 'fish', 'beads', 'bowl'];

/** The cuju ball (the starter relic): bounces per kick, damage percent, kick cooldown. */
export interface RelicLevel {
  hits: number;
  damage: number;
  cooldown: number;
}

export const RELIC_LEVELS: readonly RelicLevel[] = [
  { hits: 3, damage: 100, cooldown: ticks(0.9) },
  { hits: 4, damage: 100, cooldown: ticks(0.9) },
  { hits: 4, damage: 140, cooldown: ticks(0.9) },
  { hits: 4, damage: 140, cooldown: ticks(0.7) },
  { hits: 5, damage: 180, cooldown: ticks(0.7) },
];

/**
 * The staff: a close sweep over a half circle toward the target (a full circle awakened),
 * hitting everything inside `reach` at `damage` percent and knocking mobs back `knockback`.
 */
export interface StaffLevel {
  damage: number;
  cooldown: number;
  reach: number;
  knockback: number;
}

function st(damage: number, cooldown: number, reach: number, knockback: number): StaffLevel {
  return { damage, cooldown: ticks(cooldown), reach: toFp(reach), knockback: toFp(knockback) };
}

export const STAFF_LEVELS: readonly StaffLevel[] = [
  st(220, 0.8, 270, 90),
  st(220, 0.8, 300, 90),
  st(300, 0.8, 300, 110),
  st(300, 0.65, 320, 110),
  st(400, 0.65, 340, 130),
];

/** Ruyi Staff: the sweep goes all the way round and reaches further. */
export const STAFF_AWAKENED: StaffLevel = st(400, 0.65, 440, 150);

export const STAFF = {
  /** The swing starts when a target is this much further than the reach (it is still closing in). */
  startPercent: 115,
};

/**
 * The wooden fish: every tap sends a sound ring out from the hero to `reach`, hitting each
 * enemy it passes once at `damage` percent.
 */
export interface FishLevel {
  damage: number;
  cooldown: number;
  reach: number;
}

function fl(damage: number, cooldown: number, reach: number): FishLevel {
  return { damage, cooldown: ticks(cooldown), reach: toFp(reach) };
}

export const FISH_LEVELS: readonly FishLevel[] = [
  fl(150, 1.1, 360),
  fl(150, 1.1, 400),
  fl(200, 1.1, 400),
  fl(200, 0.9, 430),
  fl(280, 0.9, 460),
];

/** Stunning Bell: a wider ring, and every `stunEvery`th one stuns what it passes (FISH). */
export const FISH_AWAKENED: FishLevel = fl(280, 0.9, 520);

export const FISH = {
  /** The hero taps when a target is this close (a share of the reach): the ring has to reach it. */
  startPercent: 90,
  ringSpeed: perTick(1500),
  /** Stunning Bell: every this many rings stun mobs and the elite (not the boss) this long. */
  stunEvery: 4,
  stun: ticks(1),
};

/**
 * Prayer beads: `count` beads circle the hero at `orbit`, one turn every `turn`, and hit each
 * enemy they touch once per pass at `damage` percent.
 */
export interface BeadsRing {
  count: number;
  damage: number;
  turn: number;
  orbit: number;
}

function br(count: number, damage: number, turn: number, orbit = 150): BeadsRing {
  return { count, damage, turn: ticks(turn), orbit: toFp(orbit) };
}

export const BEADS_LEVELS: readonly BeadsRing[] = [
  br(3, 70, 1.6),
  br(4, 70, 1.6),
  br(4, 90, 1.4),
  br(5, 90, 1.4),
  br(6, 120, 1.2),
];

/** 108 Beads: a ring inside and one outside, the outer turning the other way. */
export const BEADS_AWAKENED: readonly BeadsRing[] = [br(6, 120, 1.2, 115), br(6, 120, 1.2, 250)];

export const BEADS = {
  /** A bead touches what is this close to it (the horde stands at 70 from the hero, inside it). */
  radius: toFp(85),
};

/**
 * The alms bowl: thrown at a target in `reach`, it flies that far and comes back to the hero,
 * hitting each enemy it passes once each way at `damage` percent; on the way out it drags up to
 * `carry` mobs along and leaves them at the far end.
 */
export interface BowlLevel {
  damage: number;
  cooldown: number;
  reach: number;
  carry: number;
}

function bw(damage: number, cooldown: number, reach: number, carry: number): BowlLevel {
  return { damage, cooldown: ticks(cooldown), reach: toFp(reach), carry };
}

export const BOWL_LEVELS: readonly BowlLevel[] = [
  bw(150, 1, 480, 3),
  bw(150, 1, 520, 4),
  bw(200, 1, 520, 4),
  bw(200, 0.85, 560, 5),
  bw(280, 0.85, 600, 6),
];

/** Bottomless Bowl: up to `carry` mobs it touches are swallowed, their experience given at once. */
export const BOWL_AWAKENED: BowlLevel = bw(280, 0.85, 640, 8);

export const BOWL = {
  speed: perTick(1400),
  /** The bowl touches what is this close to it. */
  radius: toFp(80),
  /** A carried mob further than this from the bowl was knocked away (it respawned): let go. */
  hold: toFp(200),
  /** The bowl is caught when it comes this close to the hero. */
  catch: toFp(60),
};
