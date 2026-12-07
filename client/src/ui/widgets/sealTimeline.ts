// The timing of a seal being stamped (sealStamp.ts) and of the level-up pick it seals (cardPick.ts),
// as poses at a time, so they are tested without Pixi. docs/art-direction.md section 10: a stamp
// drops fast, squashes once and stays, no bounce. The pick keeps the old exit's length (PICK_TIME):
// the run already plays on under it from the next frame, so the ceremony never holds the player up.

import { clamp01, outCubic } from '../motion/ease';

/** Seconds the seal falls, from STAMP_FROM times its size down to its own. */
export const STAMP_DROP = 0.08;
export const STAMP_FROM = 1.6;
/** Seconds the squash at the impact takes to settle, and how wide it spreads at the start. */
export const STAMP_SQUASH = 0.07;
const SQUASH = 0.12;
/** Seconds the impact lines and the flung ink last. */
export const STAMP_IMPACT = 0.2;
/** Seconds until the seal is still (its impact lines may still be flying). */
export const STAMP_SETTLED = STAMP_DROP + STAMP_SQUASH;
/** Seconds until nothing about the seal moves any more. */
export const STAMP_END = STAMP_DROP + Math.max(STAMP_SQUASH, STAMP_IMPACT);

export interface StampPose {
  scaleX: number;
  scaleY: number;
  alpha: number;
  /** The impact's progress 0..1 once the seal has landed, null before it lands and after it is gone. */
  impact: number | null;
  landed: boolean;
}

/** The seal `t` seconds after it starts to fall. */
export function stampPose(t: number): StampPose {
  const k = clamp01(t / STAMP_DROP);
  // a fall speeds up: the size closes in on the paper fastest just before it lands
  const s = STAMP_FROM + (1 - STAMP_FROM) * k * k;
  const landed = t >= STAMP_DROP;
  const u = clamp01((t - STAMP_DROP) / STAMP_SQUASH);
  const q = landed ? SQUASH * (1 - u) * (1 - u) : 0;
  const d = (t - STAMP_DROP) / STAMP_IMPACT;
  return {
    scaleX: s * (1 + q),
    scaleY: s * (1 - q),
    alpha: outCubic(clamp01(k * 2.5)),
    impact: landed && d < 1 ? d : null,
    landed,
  };
}

/** Whether the seal lands between `from` (exclusive) and `to` (inclusive) seconds: its thump plays then. */
export function landsBetween(from: number, to: number): boolean {
  return from < STAMP_DROP && to >= STAMP_DROP;
}

/** The cards not taken drop this far and fade over PICK_OUT seconds, the shade and the heading with them. */
export const PICK_OUT = 0.18;
/** The pick's whole length, seconds: the old exit's to the bit (the others sank over 0.18, then the card faded over 0.14). */
export const PICK_TIME = PICK_OUT + 0.14;
/** How far the cards not taken drop. */
export const PICK_DROP = 90;
/** The card taken stays until this, its seal stamped, then fades over the rest of PICK_TIME. */
export const PICK_HOLD = 0.21;
/** How much the card taken gives under the seal's impact. */
const GIVE = 0.02;

export interface PickPose {
  /** The cards not taken: how far they have dropped, and their opacity. */
  restY: number;
  restAlpha: number;
  /** The shade, the heading and the hint. */
  backAlpha: number;
  /** The card taken: its opacity and its scale (a little give under the seal). */
  chosenAlpha: number;
  chosenScale: number;
}

/** The paper pick `t` seconds after the card was taken; the seal starts to fall at once. */
export function pickPose(t: number): PickPose {
  const k = clamp01(t / PICK_OUT);
  const u = clamp01((t - STAMP_DROP) / STAMP_SQUASH);
  const give = t >= STAMP_DROP ? GIVE * (1 - u) : 0;
  return {
    // they fall away: slow to leave, faster as they go
    restY: PICK_DROP * k * k,
    restAlpha: 1 - outCubic(k),
    backAlpha: 1 - k,
    chosenAlpha: 1 - clamp01((t - PICK_HOLD) / (PICK_TIME - PICK_HOLD)),
    chosenScale: 1 - give,
  };
}
