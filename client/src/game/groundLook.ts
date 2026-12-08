// The late ground's timing in the view (groundView.ts), free of Pixi so it is tested alone.

/** How far a hazard's warning ring has filled in, 0..1 (1 once it strikes). */
export function warnShare(age: number, warn: number): number {
  if (warn <= 0) return 1;
  return Math.max(0, Math.min(1, age / warn));
}

/** A hazard's brightness: it pops in over 3 ticks and fades over its last 6. */
export function hazardGlow(age: number, warn: number, life: number): number {
  const rise = Math.min(1, Math.max(0, age) / 3);
  const end = Math.max(warn, life);
  const fade = Math.min(1, Math.max(0, end - age) / 6);
  return Math.max(0.15, Math.min(rise, fade));
}
