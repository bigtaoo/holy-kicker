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

/** Where a fuse ghost is in its clock (engine late.ts): lit and standing, dashing, or counting down beside a hero who stood still. */
export type FusePhase = 'lit' | 'dash' | 'count' | null;

/**
 * A fuse ghost's phase and how far through it (0..1), from its clock `t` (ticks; below 0 lit then
 * dashing for the last `dash`, above 0 counting down `mark` to a blast where it stands).
 */
export function fusePhase(t: number, warn: number, dash: number, mark: number): { phase: FusePhase; k: number } {
  if (t > 0) return { phase: 'count', k: clamp01(1 - t / mark) };
  if (t === 0) return { phase: null, k: 0 };
  if (t < -dash) return { phase: 'lit', k: clamp01((t + warn + dash) / warn) };
  return { phase: 'dash', k: clamp01(1 - -t / dash) };
}

/**
 * Where the ghost soldiers stand in their column, as (along, side) offsets from its middle: two
 * ranks about `pitch` apart along a band `len` each way and `half` either side, the second rank
 * staggered half a pitch so the column reads as a crowd, not a grid.
 */
export function soldierRanks(len: number, half: number, pitch: number): { along: number; side: number }[] {
  const out: { along: number; side: number }[] = [];
  const n = Math.max(1, Math.floor((2 * len) / pitch));
  // spread evenly, so the column fills its band to both ends
  const step = (2 * len) / n;
  for (let rank = 0; rank < 2; rank++) {
    const side = (rank ? 1 : -1) * half * 0.45;
    for (let i = 0; i < n; i++) out.push({ along: -len + step * (i + (rank ? 0.75 : 0.25)), side });
  }
  return out;
}

/** A prop worn by a hero's touch shrinks a little before it breaks: its scale at `hp` of `kick`. */
export function propScale(hp: number, kick: number): number {
  return 0.75 + (0.25 * Math.max(0, Math.min(kick, hp))) / kick;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * How brightly a vent glows (0..1) at its clock `t` (ticks to its next eruption, reset to `beat`
 * when it erupts): it wells up over the `warn` before its blast strikes and dies down after.
 */
export function ventGlow(t: number, beat: number, warn: number): number {
  const since = beat - t;
  if (since < 0 || warn <= 0) return 0;
  if (since <= warn) return since / warn;
  return Math.max(0, 1 - (since - warn) / warn);
}
