// Ground decorations scattered over the field to break up the repeating grass tile: small
// props (tufts, rocks, stumps) and large faint colour patches whose size has nothing to do
// with the tile period. Pure placement; drawn by decoView.ts under every figure.

export interface DecoKind {
  name: string;
  /** Relative chance among the props. */
  weight: number;
  /** Drawn size, longest side in world units. */
  size: number;
  /** A landmark (a shrine, a gate, a pagoda): placed apart on a coarse grid of its own, with the
   * small props cleared round it, instead of in the props' cells. */
  landmark?: boolean;
}

export interface DecoParams {
  /** Half the field side, world units. */
  field: number;
  /** One jittered grid cell per possible prop. */
  cell: number;
  /** Chance a cell gets a prop. */
  fill: number;
  /** Faint patches: grid cell, and the patch size range in world units. */
  patchCell: number;
  patchMin: number;
  patchMax: number;
  /** Landmarks: one coarse grid cell each, with this chance. */
  landmarkCell: number;
  landmarkFill: number;
}

export const DECO: DecoParams = {
  field: 4000,
  cell: 300,
  fill: 0.6,
  patchCell: 1000,
  patchMin: 1100,
  patchMax: 2200,
  landmarkCell: 2000,
  landmarkFill: 0.5,
};

export interface DecoItem {
  /** Index into the kinds, or -1 for a faint patch. */
  kind: number;
  x: number;
  y: number;
  /** Longest side in world units. */
  size: number;
  flip: boolean;
  /** Patches only: darker (true) or lighter grass. */
  dark: boolean;
}

/** Park-Miller, so a seed always gives the same field. */
export function seeded(seed: number): () => number {
  let s = Math.max(1, Math.floor(seed) % 2147483647);
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A weighted pick among `idx` (indices into `kinds`) for `pick` in [0, their total weight). */
function pickKind(kinds: readonly DecoKind[], idx: readonly number[], pick: number): number {
  let acc = 0;
  for (const i of idx) {
    acc += kinds[i].weight;
    if (pick < acc) return i;
  }
  return idx[idx.length - 1];
}

/** Landmarks, one per coarse cell at most, kept to the middle half of their cell so two never
 * crowd each other, and clear of the start by more than their size. Their own random stream,
 * so the small props fall where they always did. */
function placeLandmarks(kinds: readonly DecoKind[], idx: readonly number[], p: DecoParams, seed: number, clear: number): DecoItem[] {
  const out: DecoItem[] = [];
  const total = idx.reduce((s, i) => s + kinds[i].weight, 0);
  if (total <= 0) return out;
  const rand = seeded(seed * 31 + 11);
  const c = p.landmarkCell;
  for (let y = -p.field; y < p.field; y += c) {
    for (let x = -p.field; x < p.field; x += c) {
      const lx = x + c * (0.25 + rand() * 0.5);
      const ly = y + c * (0.25 + rand() * 0.5);
      const keep = rand() < p.landmarkFill;
      const kind = pickKind(kinds, idx, rand() * total);
      const scale = 0.9 + rand() * 0.2;
      const flip = rand() < 0.5;
      const size = kinds[kind].size * scale;
      if (!keep || Math.hypot(lx, ly) < clear + size) continue;
      out.push({ kind, x: lx, y: ly, size, flip, dark: false });
    }
  }
  return out;
}

/** The shortest distance from a to b along a field that wraps every `period`. */
function wrapGap(a: number, b: number, period: number): number {
  const d = Math.abs(a - b) % period;
  return Math.min(d, period - d);
}

/** Faint patches first (they lie lowest), then props, both on a jittered grid so neither
 * clumps nor lines up, then landmarks (DecoKind.landmark) on a coarse grid of their own, drawn
 * over any patch, with the props round them cleared. Props keep a clear area round the start. */
export function scatterDeco(kinds: readonly DecoKind[], p: DecoParams = DECO, seed = 7, clear = 250): DecoItem[] {
  const rand = seeded(seed);
  const out: DecoItem[] = [];
  const grid = (cell: number, each: (x: number, y: number) => void) => {
    for (let y = -p.field; y < p.field; y += cell) {
      for (let x = -p.field; x < p.field; x += cell) each(x + rand() * cell, y + rand() * cell);
    }
  };
  grid(p.patchCell, (x, y) => {
    out.push({ kind: -1, x, y, size: p.patchMin + rand() * (p.patchMax - p.patchMin), flip: rand() < 0.5, dark: rand() < 0.6 });
  });
  const small = kinds.flatMap((k, i) => (k.landmark ? [] : [i]));
  const big = kinds.flatMap((k, i) => (k.landmark ? [i] : []));
  const landmarks = placeLandmarks(kinds, big, p, seed, clear);
  const total = small.reduce((s, i) => s + kinds[i].weight, 0);
  const period = p.field * 2;
  // a prop this close to a landmark would stand on it: its half size, the prop's, and a step
  const crowds = (x: number, y: number, size: number) =>
    landmarks.some((l) => Math.hypot(wrapGap(x, l.x, period), wrapGap(y, l.y, period)) < (l.size + size) / 2 + 40);
  if (total > 0) {
    grid(p.cell, (x, y) => {
      const keep = rand() < p.fill;
      const pick = rand() * total;
      const scale = 0.8 + rand() * 0.4;
      const flip = rand() < 0.5;
      if (!keep || x * x + y * y < clear * clear) return;
      const kind = pickKind(kinds, small, pick);
      const size = kinds[kind].size * scale;
      if (crowds(x, y, size)) return;
      out.push({ kind, x, y, size, flip, dark: false });
    });
  }
  return out.concat(landmarks);
}
