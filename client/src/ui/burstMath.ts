import { clamp01, outCubic } from './motion/ease';

// Where the pieces of a reward burst are at a moment of it (rewardFx.ts draws them): dust puffs
// rolling out along the ground from a landing, sparks flung out in a ring and falling a little,
// and the halo's flare. `q` is the burst's progress 0..1. The spread is fixed per index (a
// golden-angle walk, no randomness), so a view rebuilt mid-burst draws the same frame. Pure maths.

export interface Puff {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

/** `n` puffs from a landing at (0, 0): they roll out to either side (`spread` at most), swell, rise a little and fade. */
export function dustPuffs(n: number, q: number, spread: number): Puff[] {
  const e = outCubic(q);
  return Array.from({ length: n }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    // the near ones slower and bigger, the far ones quick and small
    const reach = spread * (0.45 + 0.55 * ((i * 0.618) % 1));
    const lift = 10 + 26 * ((i * 0.37) % 1);
    return {
      x: side * reach * e,
      y: -lift * e,
      r: (14 + 10 * ((i * 0.71) % 1)) * (0.6 + 0.7 * e),
      alpha: 0.75 * (1 - q) * clamp01(q * 6),
    };
  });
}

export interface Spark {
  x: number;
  y: number;
  size: number;
  rot: number;
  alpha: number;
}

const GOLDEN = 2.399963;

/** `n` sparks flung out from (0, 0) to about `reach`, falling a touch under gravity as they go, shrinking at the end. */
export function burstSparks(n: number, q: number, reach: number, size = 18): Spark[] {
  const e = outCubic(q);
  return Array.from({ length: n }, (_, i) => {
    const a = i * GOLDEN - Math.PI / 2;
    const d = reach * (0.6 + 0.4 * ((i * 0.53) % 1)) * e;
    return {
      x: Math.cos(a) * d,
      y: Math.sin(a) * d + 60 * q * q,
      size: size * (0.7 + 0.5 * ((i * 0.29) % 1)) * (1 - 0.6 * q),
      rot: a + q * 3,
      alpha: q < 0.7 ? 1 : Math.max(0, 1 - (q - 0.7) / 0.3),
    };
  });
}

/** Rays behind a landing: [alpha, scale, rotation] at progress q, a flash that opens out and fades. */
export function rayState(q: number, peak = 0.6): [number, number, number] {
  const alpha = peak * (q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85);
  return [Math.max(0, alpha), 0.55 + 0.6 * outCubic(q), q * 0.5];
}
