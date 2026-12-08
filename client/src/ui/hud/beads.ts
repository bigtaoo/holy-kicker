// Prayer beads (docs/art-direction.md sections 6 and 13): the HUD's progress drawn as a string of
// beads instead of a flat bar, the experience along the top and the Holy Kick's charge as a ring.
// Where the beads sit and how many are lit; pure, so it is tested without Pixi.

/** One bead's middle and radius. */
export interface Bead {
  x: number;
  y: number;
  r: number;
}

/** Room each bead takes along the string, as a share of its own width: the rest is the cord. */
const PITCH = 1.24;

/**
 * Beads `d` wide strung along a row `w` long (from x 0, on y 0), as many as fit with the cord showing
 * between them, at least `min`, spread evenly so the first and the last touch the row's ends.
 */
export function beadRow(w: number, d: number, min = 9): Bead[] {
  const n = Math.max(min, Math.round(w / (d * PITCH)));
  const step = w / n;
  const r = Math.min(d, step / PITCH) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * step, y: 0, r }));
}

/** `n` beads of radius `r` round a ring of radius `ring` about (0, 0), the first at the top, going clockwise. */
export function beadRing(n: number, ring: number, r: number): Bead[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * 2 * Math.PI;
    return { x: Math.cos(a) * ring, y: Math.sin(a) * ring, r };
  });
}

/** How many of `n` beads a share 0..1 lights, a bead lit only once it is wholly earned. */
export function litBeads(share: number, n: number): number {
  return Math.max(0, Math.min(n, Math.floor(share * n + 1e-9)));
}
