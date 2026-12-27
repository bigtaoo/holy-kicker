// The UI's easing curves and spring, shared by every screen so motion feels like one hand made
// it (docs/design.md "UI motion"). Pure: no Pixi, no clocks; callers pass progress or dt.

export const clamp01 = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Fast out, soft landing: panels, slides, fades. */
export const outCubic = (t: number): number => {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
};

/** Overshoots by about 10% before settling: pops, stamps, a button springing back. */
export const outBack = (t: number, overshoot = 1.70158): number => {
  const u = clamp01(t) - 1;
  return 1 + u * u * ((overshoot + 1) * u + overshoot);
};

/** Slow at both ends: breathing, pulses, a highlight sliding along. */
export const inOutSine = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

/** A light wobble that settles by the end: a badge landing, an icon bouncing. */
export const outElastic = (t: number): number => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  return 1 + 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 4.5)) * 0.6;
};

/** Seconds before the `i`th item of a list starts, `step` apart, capped so a long list never waits long. */
export const stagger = (i: number, step = 0.04, cap = 0.32): number => Math.min(cap, Math.max(0, i) * step);

/** A value chasing a target like a damped spring: `v` is its speed, kept between steps. */
export interface Spring {
  x: number;
  v: number;
}

/** Steps `s` toward `target` over `dt` seconds. `freq` is the natural frequency in Hz; `damping`
 *  1 settles without overshoot, below 1 overshoots. Sub-stepped, so a long frame stays stable. */
export function spring(s: Spring, target: number, dt: number, freq = 6, damping = 0.6): Spring {
  const w = 2 * Math.PI * freq;
  let left = Math.min(Math.max(0, dt), 0.25);
  while (left > 0) {
    const h = Math.min(left, 1 / 120);
    s.v += (-w * w * (s.x - target) - 2 * damping * w * s.v) * h;
    s.x += s.v * h;
    left -= h;
  }
  return s;
}

/** Whether a spring has come to rest at `target`; settles it exactly there when so. */
export function springRest(s: Spring, target: number, eps = 0.001): boolean {
  if (Math.abs(s.x - target) > eps || Math.abs(s.v) > eps * 10) return false;
  s.x = target;
  s.v = 0;
  return true;
}

/** A chest waiting to be opened jiggles now and then: its tilt and hop `t` seconds in, still between jiggles. */
export function jiggleAt(t: number, period = 2.6): { rot: number; hop: number } {
  const u = ((t % period) + period) % period;
  const q = u / 0.5;
  if (q >= 1) return { rot: 0, hop: 0 };
  return { rot: 0.12 * Math.sin(q * 3 * 2 * Math.PI) * (1 - q), hop: 16 * Math.sin(Math.PI * q) };
}
