import { BEADS_AWAKENED, BEADS_LEVELS, BOWL_AWAKENED, BOWL_LEVELS, FISH_AWAKENED, FISH_LEVELS, RELIC_AWAKENED, RELIC_LEVELS, STAFF_AWAKENED,
  STAFF_LEVELS, type BeadsRing, type BowlLevel, type FishLevel, type RelicId, type RelicLevel, type StaffLevel } from './content';
import { perTick, ticks, toFp } from './math/fixed';

// Relic forms (docs/mastery.md Part 2, docs/content.md "Relics"): each relic has two forms
// earned by mastery, sidegrades the player picks before a run (RunConfig.form). A form is the
// relic's level table with a few numbers changed, plus at most one behaviour flag read by the
// relic's system. The awakening applies on top: an awakened relic in a form keeps the form's
// changes over the awakened row. No form (undefined) is the base relic, exactly as before.

export type FormId = 1 | 2;

/**
 * What a form does besides its numbers: heavy (the ball does not bounce and knocks its target
 * back), whirl (the staff sweeps the full circle), thrust (the staff jabs a narrow line), push
 * (the fish's ring pushes mobs back), fling (a bead flies out at a foe and back), twin (two
 * bowls at two targets), spin (the bowl stops on its target, at least spinNear percent of its
 * reach out and at most its far end, and spins).
 */
export type FormFlag = 'heavy' | 'whirl' | 'thrust' | 'push' | 'fling' | 'twin' | 'spin';

/** The flag of each relic's forms A and B, null where the form is numbers only. */
export const FORM_FLAGS: Readonly<Record<RelicId, readonly [FormFlag | null, FormFlag | null]>> = {
  ball: [null, 'heavy'],
  staff: ['whirl', 'thrust'],
  fish: [null, 'push'],
  beads: [null, 'fling'],
  bowl: ['twin', 'spin'],
};

/** The forms' tuning numbers besides the level tables. */
export const FORM = {
  /** Heavy Kick: how far the target is knocked (mobs and elites; the boss stands). */
  heavyKnock: toFp(120),
  /** Thrust: the jab's half angle (45 degrees of 360, in brads). */
  thrustHalf: Math.trunc(65536 / 8),
  /** Great Bell: how far a ring pushes the mobs it hits. */
  bellPush: toFp(60),
  /** Flung Bead: ticks between two throws, the reach it looks for a foe in, its speed. */
  flingEvery: ticks(1.5),
  flingRange: toFp(600),
  flingSpeed: perTick(1800),
  /** Twin Bowls: the second bowl's turn off the first when there is no second target (brads, 40 degrees). */
  twinTurn: Math.trunc((65536 * 40) / 360),
  /** Spinning Bowl: ticks it spins where it stops, ticks between two pulses, the pulses' reach. */
  spinTicks: ticks(0.6),
  spinEvery: ticks(0.2),
  spinRadius: toFp(160),
  /** Spinning Bowl: the nearest it stops, percent of its reach, so a close foe is drawn away from the hero, not onto him. */
  spinNear: 60,
  /** Spinning Bowl: a pulse's damage, percent of the bowl's. */
  spinDamage: 130,
  /** Spinning Bowl: each pulse draws the mobs within spinPull this much towards it. */
  spinPull: toFp(320),
  spinDraw: toFp(45),
};

/** v at p percent, truncated. */
function pc(v: number, p: number): number {
  return Math.trunc((v * p) / 100);
}

/** A relic's rows in one form: the five levels and the awakened one. */
export interface FormTable<T> {
  levels: readonly T[];
  awakened: T;
}

function table<T>(levels: readonly T[], awakened: T, f: (row: T) => T): FormTable<T> {
  return { levels: levels.map(f), awakened: f(awakened) };
}

/** Skimming Kick: three more bounces at 65 %; Heavy Kick: one hit at 300 %, kicked 15 % sooner. */
export const BALL_FORMS: readonly [FormTable<RelicLevel>, FormTable<RelicLevel>] = [
  table(RELIC_LEVELS, RELIC_AWAKENED, (r) => ({ ...r, hits: r.hits + 3, damage: pc(r.damage, 65) })),
  table(RELIC_LEVELS, RELIC_AWAKENED, (r) => ({ ...r, hits: 1, damage: pc(r.damage, 300), cooldown: pc(r.cooldown, 85) })),
];

/** Whirl: the full circle at 85 % reach; Thrust: a narrow jab at 170 % reach and 170 % damage. */
export const STAFF_FORMS: readonly [FormTable<StaffLevel>, FormTable<StaffLevel>] = [
  table(STAFF_LEVELS, STAFF_AWAKENED, (r) => ({ ...r, reach: pc(r.reach, 85) })),
  table(STAFF_LEVELS, STAFF_AWAKENED, (r) => ({ ...r, reach: pc(r.reach, 170), damage: pc(r.damage, 170) })),
];

/** Quick Taps: rings 0.6 x as far apart at 75 % reach; Great Bell: half as often at 120 % reach. */
export const FISH_FORMS: readonly [FormTable<FishLevel>, FormTable<FishLevel>] = [
  table(FISH_LEVELS, FISH_AWAKENED, (r) => ({ ...r, cooldown: pc(r.cooldown, 60), reach: pc(r.reach, 75) })),
  table(FISH_LEVELS, FISH_AWAKENED, (r) => ({ ...r, cooldown: pc(r.cooldown, 200), reach: pc(r.reach, 120) })),
];

const wide = (r: BeadsRing): BeadsRing => ({ ...r, count: Math.max(1, r.count - 1), damage: pc(r.damage, 120),
  orbit: Math.trunc((r.orbit * 230) / 150) });

/** Wide Ring: the ring at 230 with one bead fewer, each 120 %; Flung Bead: the base ring, a bead thrown now and then. */
export const BEADS_FORMS: readonly [FormTable<readonly BeadsRing[]>, FormTable<readonly BeadsRing[]>] = [
  { levels: BEADS_LEVELS.map((r) => [wide(r)]), awakened: BEADS_AWAKENED.map(wide) },
  { levels: BEADS_LEVELS.map((r) => [r]), awakened: BEADS_AWAKENED },
];

/**
 * Twin Bowls: two bowls at 50 % and 70 % reach, each dragging half as many, thrown 1.6 x as far apart;
 * Spinning Bowl: the base bowl, stopping on its target to spin.
 */
export const BOWL_FORMS: readonly [FormTable<BowlLevel>, FormTable<BowlLevel>] = [
  table(BOWL_LEVELS, BOWL_AWAKENED,
    (r) => ({ ...r, damage: pc(r.damage, 50), reach: pc(r.reach, 70), cooldown: pc(r.cooldown, 160),
      carry: Math.max(1, Math.trunc(r.carry / 2)) })),
  table(BOWL_LEVELS, BOWL_AWAKENED, (r) => r),
];

/** The flag of `relic` in form `form` (null for the base relic or a numbers-only form). */
export function formFlag(relic: RelicId, form: FormId | undefined): FormFlag | null {
  return form ? FORM_FLAGS[relic][form - 1] : null;
}

/** The row of a form table for a relic at `level` (1-based), or awakened. */
export function formRow<T>(t: FormTable<T>, level: number, awakened: boolean): T {
  return awakened ? t.awakened : t.levels[level - 1];
}
