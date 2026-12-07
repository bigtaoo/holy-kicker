import { reducedMotion } from '../layout/media';

// Whether UI motion plays or every tween jumps to its end. It jumps under the system's reduced
// motion, under the dev switch ?still (to judge a screen's final layout) and in tests, whose
// layout and bounds checks read a screen a few frames after it opens.

let forced: boolean | null = null;
let still = false;

/** Dev: the ?still switch, read by boot in development builds only. */
export function setStill(on: boolean): void {
  still = on;
}

/** Tests force motion on or off; `null` goes back to the system's setting. */
export function setMotionInstant(on: boolean | null): void {
  forced = on;
}

/** True when tweens should show their end at once. */
export function motionInstant(): boolean {
  return forced ?? (still || reducedMotion());
}
