import { FORM, FP } from '@hk/engine';

// The Spinning Bowl form (engine forms.ts, systems/bowl.ts), pure (bowlView.ts draws it): a
// bowl standing at its far end spins faster and pulses every FORM.spinEvery ticks, each pulse a
// ring that grows from the bowl to FORM.spinRadius and fades, over a steady ring at that reach.

/** The pulses' reach in world units. */
export const SPIN_RADIUS = FORM.spinRadius / FP;

interface SpinBowl {
  travel: number;
  back: boolean;
  spin?: number;
}

/** 0..1 through the bowl's current pulse (`alpha` the tick's interpolation), or null while it flies. */
export function spinPhase(b: SpinBowl, alpha: number, every = FORM.spinEvery): number | null {
  if (b.spin === undefined || b.back || b.travel > 0 || b.spin <= 0) return null;
  const since = (every - (b.spin % every)) % every;
  return Math.min(1, (since + alpha) / every);
}

/** A pulse ring `k` (0..1) of the way out from a bowl of radius `from`: its radius and alpha. */
export function pulseRing(k: number, from: number, to = SPIN_RADIUS): { r: number; alpha: number } {
  const e = 1 - (1 - k) * (1 - k);
  return { r: from + (to - from) * e, alpha: 1 - k };
}
