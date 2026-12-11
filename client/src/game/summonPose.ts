import { TICK_RATE } from '@hk/engine';

// How the summons move on top of where the sim has them (summonView.ts), kept pure for tests: a lion's
// trot bob and its pounce's arc and landing squash, a wooden man rising out of the ground and twisting
// round once at each sweep, a lantern's float up and down its flight and its sway.

export interface Pose {
  /** Height over the ground, in world units. */
  lift: number;
  sx: number;
  sy: number;
  turn: number;
  alpha: number;
}

/** A pounce's arc height; the trot's bob and how fast it bobs (radians a second). */
const POUNCE_ARC = 140;
const BOB = 6;
const BOB_RATE = 10;
/** The last part of a pounce squashed for its landing. */
const LAND = 0.85;
/** A wooden man rises over this many seconds, and twists round in TWIST seconds after a sweep. */
const RISE = 0.25;
const TWIST = 0.3;
/** A lantern leaves at chest height and floats up to this over its flight; it sways by SWAY radians. */
const CHEST = 60;
const FLOAT = 160;
const SWAY = 0.12;

/**
 * kind 'lion': `u` is how far through its pounce (-1 on the ground), `phase` seconds for its bob.
 * kind 'wooden': `u` is its age in ticks, `twist` seconds since it last swept.
 * kind 'lantern': `u` is how far through its flight, `phase` seconds for its sway.
 */
export function summonPose(kind: 'lion' | 'wooden' | 'lantern', u: number, twist: number, phase: number): Pose {
  if (kind === 'lion') {
    if (u < 0) return { lift: Math.abs(Math.sin(phase * BOB_RATE)) * BOB, sx: 1, sy: 1, turn: 0, alpha: 1 };
    const land = u > LAND;
    return { lift: POUNCE_ARC * 4 * u * (1 - u), sx: land ? 1.12 : 0.95, sy: land ? 0.85 : 1.08, turn: 0, alpha: 1 };
  }
  if (kind === 'wooden') {
    const rise = Math.min(1, u / (RISE * TICK_RATE));
    // up out of the ground with a small overshoot
    const sy = rise < 1 ? rise * (1.15 - 0.15 * rise) : 1;
    const sx = twist < TWIST ? Math.cos((twist / TWIST) * Math.PI * 2) : 1;
    return { lift: 0, sx: Math.abs(sx) < 0.15 ? 0.15 * Math.sign(sx || 1) : sx, sy, turn: 0, alpha: 1 };
  }
  return { lift: CHEST * (1 - u) + FLOAT * Math.sin(Math.PI * u), sx: 1, sy: 1, turn: Math.sin(phase * 3) * SWAY, alpha: 1 };
}
