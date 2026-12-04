// The ink brush swash under a title (docs/art-direction.md section 6), as pure geometry that
// brushSwash.ts draws: one flat stroke of a loaded brush, pressed down bluntly on the left, rising
// a little as it runs right, then lifting off in a dry tail that splits into bristle streaks. It
// wipes in from left to right (section 10): `reveal` is how far along the stroke the brush is.

/** Seconds the swash takes to wipe in. */
export const SWASH_WIPE = 0.2;

/** Points along the stroke's edges. */
const STEPS = 40;
/** Where the solid body gives way to the bristle streaks, along the stroke (it frays between these). */
const BODY_END = 0.74;
const BODY_FRAY = 0.1;
/** Where the streaks start, under the body, and the bands of the stroke's thickness each one takes (0 top, 1 bottom) and where it ends. */
const STRANDS_FROM = 0.56;
const STRANDS: readonly { top: number; bottom: number; end: number }[] = [
  { top: 0.06, bottom: 0.17, end: 0.88 },
  { top: 0.22, bottom: 0.38, end: 0.97 },
  { top: 0.43, bottom: 0.55, end: 0.91 },
  { top: 0.6, bottom: 0.75, end: 1 },
  { top: 0.8, bottom: 0.88, end: 0.84 },
  { top: 0.91, bottom: 0.99, end: 0.93 },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const outCubic = (k: number) => 1 - (1 - k) ** 3;

/** How much of the swash shows `age` seconds after it starts wiping in: 0 to 1. */
export function swashWipe(age: number): number {
  return outCubic(clamp01(age / SWASH_WIPE));
}

/** A dry brush's wobble at `u` along the stroke, about ±1. */
function rag(u: number, seed: number): number {
  return 0.6 * Math.sin(u * 23 + seed) + 0.3 * Math.sin(u * 57 + seed * 2.3) + 0.1 * Math.sin(u * 131 + seed * 5.1);
}

/** The pressure at `u`: the blunt press on the left, full through the middle, lifting off on the right. */
function press(u: number): number {
  if (u < 0.08) return 0.72 + 0.28 * Math.sin((u / 0.08) * Math.PI / 2);
  if (u > 0.62) return 1 - 0.5 * ((u - 0.62) / 0.38) ** 1.4;
  return 1;
}

/** The stroke's top and bottom edges at `u`, for a stroke `len` long and `thick` thick centred on the origin. */
function edges(u: number, len: number, thick: number): { x: number; top: number; bottom: number } {
  // rising a little to the right, with a slight arch
  const mid = thick * (0.06 - 0.12 * u) - thick * 0.05 * Math.sin(Math.PI * u);
  const half = (thick / 2) * press(u);
  // the brush lifts from the top first: the top edge thins more in the tail
  const lift = u > 0.62 ? 0.25 * ((u - 0.62) / 0.38) : 0;
  return {
    x: -len / 2 + u * len,
    top: mid - half * (1 - lift + 0.05 * rag(u, 1.7)),
    bottom: mid + half * (1 + 0.05 * rag(u, 4.1)),
  };
}

export interface SwashShape {
  /** The solid body, as a flat [x0, y0, x1, y1, …] polygon; empty when nothing shows. */
  body: number[];
  /** The bristle streaks of the tail, each a flat polygon; only those the brush has reached. */
  strands: number[][];
}

/** The swash `len` long and `thick` thick, centred on the origin, wiped in up to `reveal` (0 to 1). */
export function swashShape(len: number, thick: number, reveal: number): SwashShape {
  const r = clamp01(reveal);
  if (r <= 0) return { body: [], strands: [] };
  const body: number[] = [];
  // the blunt press: a rounded head on the left
  const head = edges(0, len, thick);
  const midY = (head.top + head.bottom) / 2;
  const hr = (head.bottom - head.top) / 2;
  for (let k = 0; k <= 6; k++) {
    const a = Math.PI / 2 + (k / 6) * Math.PI;
    body.push(head.x + Math.cos(a) * hr * 0.45 * Math.min(1, r * 8), midY + Math.sin(a) * hr);
  }
  // along the top to the frayed end, down that end, then back along the bottom
  const endAt = (v: number) => Math.min(r, BODY_END + BODY_FRAY * (0.5 + 0.5 * rag(v * 1.9, 2.9)));
  const top = endAt(0);
  for (let i = 1; i <= STEPS; i++) {
    const e = edges((i / STEPS) * top, len, thick);
    body.push(e.x, e.top);
  }
  for (let j = 1; j < 8; j++) {
    const v = j / 8;
    const e = edges(endAt(v), len, thick);
    body.push(e.x, e.top + (e.bottom - e.top) * v);
  }
  const bottom = endAt(1);
  for (let i = STEPS; i >= 1; i--) {
    const e = edges((i / STEPS) * bottom, len, thick);
    body.push(e.x, e.bottom);
  }
  const strands: number[][] = [];
  for (const s of STRANDS) {
    const end = Math.min(r, s.end);
    if (end <= STRANDS_FROM) continue;
    const pts: number[] = [];
    const n = 12;
    const at = (i: number) => STRANDS_FROM + ((end - STRANDS_FROM) * i) / n;
    // each streak thins to a point at its own end
    const band = (u: number, side: number) => {
      const e = edges(u, len, thick);
      const k = (u - STRANDS_FROM) / (s.end - STRANDS_FROM);
      const centre = (s.top + s.bottom) / 2;
      const share = centre + (side - centre) * (1 - 0.8 * k ** 3);
      return e.top + (e.bottom - e.top) * share;
    };
    for (let i = 0; i <= n; i++) pts.push(edges(at(i), len, thick).x, band(at(i), s.top));
    for (let i = n; i >= 0; i--) pts.push(edges(at(i), len, thick).x, band(at(i), s.bottom));
    strands.push(pts);
  }
  return { body, strands };
}
