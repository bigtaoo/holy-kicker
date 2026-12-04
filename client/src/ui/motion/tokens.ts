// The shared timings of a panel's entrance and exit (docs/design.md "UI motion"): the shade
// darkens first, then the panel comes in, scaling up a little and settling; it leaves quicker
// than it came. The pause, down and lobby panels and the card deal (cardGate.ts) all use these, so
// every modal moves the same way.

import { clamp01, outBack, outCubic } from './ease';

/** Seconds the shade behind a panel takes to darken. */
export const SHADE_IN = 0.18;
/** The panel starts after the shade has begun, seconds. */
export const PANEL_DELAY = 0.06;
/** Seconds a panel takes to come in, and the scale it grows from. */
export const PANEL_IN = 0.26;
export const PANEL_FROM = 0.94;
/** How far a heading drops into its place, units. */
export const PANEL_DROP = 40;
/** Seconds a panel takes to leave. */
export const PANEL_OUT = 0.14;
/** The overshoot of a panel's settle: just visible, never a bounce. */
export const PANEL_OVERSHOOT = 1.2;

/** A panel `age` seconds into its entrance: the shade's share, the panel's scale and its opacity. */
export function panelEnter(age: number): { shade: number; scale: number; alpha: number } {
  const p = clamp01((age - PANEL_DELAY) / PANEL_IN);
  return {
    shade: outCubic(clamp01(age / SHADE_IN)),
    scale: PANEL_FROM + (1 - PANEL_FROM) * outBack(p, PANEL_OVERSHOOT),
    alpha: outCubic(clamp01(p * 1.6)),
  };
}

/** Seconds until a panel's entrance is over. */
export const PANEL_ENTERED = Math.max(SHADE_IN, PANEL_DELAY + PANEL_IN);
