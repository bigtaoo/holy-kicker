import { inOutSine, outCubic } from './motion/ease';

// The ink-brush wipe between screens, as pure geometry (screenWipe.ts draws it): a slanted band
// of ink sweeps across from left to right, its edges ragged like a dry brush. The first half
// covers the old screen, the screens swap under full cover, the second half uncovers the new one.

/** Seconds for each half of the wipe: covering, then uncovering. */
export const WIPE_HALF = 0.15;

/** How far the band's edges lean, as a share of the screen's width from top to bottom. */
const SLANT = 0.22;
/** How far the ragged edge strays, as a share of the screen's width. */
const RAG = 0.025;
/** Points down each edge. */
const STEPS = 24;

/**
 * Where the band's leading and trailing edges are, 0 (off the left) to 1 (past the right), at
 * `t` seconds into the wipe; `t` from WIPE_HALF on is the uncovering half.
 */
export function wipeEdges(t: number): { front: number; back: number } {
  if (t < WIPE_HALF) return { front: outCubic(t / WIPE_HALF), back: 0 };
  return { front: 1, back: inOutSine((t - WIPE_HALF) / WIPE_HALF) };
}

/** True once both halves are over. */
export function wipeDone(t: number): boolean {
  return t >= 2 * WIPE_HALF;
}

/** The ragged offset of an edge at height share `v` (0 top, 1 bottom), as a share of the width. */
function rag(v: number, seed: number): number {
  return RAG * (0.6 * Math.sin(v * 17 + seed) + 0.3 * Math.sin(v * 41 + seed * 2.3) + 0.1 * Math.sin(v * 97 + seed * 5.1));
}

/** The x of an edge at `pos` (0..1 of the sweep) and height share `v`, in pixels of a `w` wide screen. */
function edgeX(w: number, pos: number, v: number, seed: number): number {
  // the sweep runs far enough past both sides that the slant and the rag are off screen at 0 and 1
  const margin = SLANT / 2 + RAG;
  const x = -margin + pos * (1 + 2 * margin) + SLANT * (0.5 - v) + rag(v, seed);
  return x * w;
}

/**
 * The ink band between its edges on a `w` x `h` screen, as a flat [x0, y0, x1, y1, …] polygon:
 * down the leading edge, back up the trailing one. Empty when the band has no width.
 */
export function inkBand(w: number, h: number, front: number, back: number): number[] {
  if (front <= back) return [];
  const pts: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const v = i / STEPS;
    pts.push(edgeX(w, front, v, 1.3), v * h);
  }
  for (let i = STEPS; i >= 0; i--) {
    const v = i / STEPS;
    // the trailing edge leaves a dry streak: a rag of its own
    pts.push(back <= 0 ? -w : edgeX(w, back, v, 4.7), v * h);
  }
  return pts;
}
