import { BALANCE } from '../meta/balance';

// The first run's beats (docs/retention.md "The first three minutes"): a short slow motion after
// its first hand-picked card blasts the crowd around the hero and after its first elite falls,
// and a camera that starts a little closer, so the opening crowd fills the screen, and eases out
// to the normal view over the first minute. Pure: Game.ts scales the sim's speed and the zoom.

/** The sim's speed `t` seconds into a slow motion of `secs` at `scale`: held low for half, then eased back up to 1. */
export function slowScale(t: number, secs: number, scale: number): number {
  if (!(t >= 0 && t < secs)) return 1;
  const k = t / secs;
  if (k < 0.5) return scale;
  const e = (k - 0.5) / 0.5;
  return scale + (1 - scale) * e * e * (3 - 2 * e);
}

/** One slow motion at a time (BALANCE.firstRun.slowMo); a new one starts over. */
export class SlowMo {
  private t = Infinity;

  start(): void {
    this.t = 0;
  }

  /** The speed factor for a frame of `real` seconds, then moves on by it. */
  step(real: number): number {
    const { secs, scale } = BALANCE.firstRun.slowMo;
    const k = slowScale(this.t, secs, scale);
    this.t += real;
    return k;
  }
}

/** The first run's camera zoom `secs` seconds of play in: BALANCE.firstRun.zoom, held, then eased out to 1. */
export function openingZoom(secs: number, z = BALANCE.firstRun.zoom): number {
  const k = Math.min(1, Math.max(0, (secs - z.hold) / z.ease));
  return z.scale + (1 - z.scale) * k * k * (3 - 2 * k);
}
