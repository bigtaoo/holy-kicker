/**
 * Where the hero's ground shadow lies: under his feet while he stands, and under his body once a
 * blow has tipped him over (killCamView.ts turns his view about his feet). Free of Pixi.
 */

/** Half-width and half-height under a standing monk of full height, world units. */
const STAND_RX = 34;
const STAND_RY = 11;
/** The same once he lies flat, as shares of his height: the shadow of a body, not of two feet. */
const LIE_RX = 0.42;
const LIE_RY = 0.12;
/** The middle of the lying body, from his feet, as a share of his height. */
const LIE_AT = 0.45;
const FULL_HEIGHT = 120;

export interface ShadowPose {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/**
 * Writes into `out` (a pose kept by the caller, so a frame allocates nothing) the shadow of a hero
 * `height` tall with his feet at (x, y), tipped over by `tilt` radians (+ to the right).
 */
export function heroShadowPose(out: ShadowPose, x: number, y: number, tilt: number, height: number): ShadowPose {
  const k = height / FULL_HEIGHT;
  const side = Math.sin(tilt);
  const lie = Math.abs(side);
  out.x = x + side * height * LIE_AT;
  out.y = y;
  out.rx = STAND_RX * k * (1 - lie) + height * LIE_RX * lie;
  out.ry = STAND_RY * k * (1 - lie) + height * LIE_RY * lie;
  return out;
}
