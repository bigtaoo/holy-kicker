// The 9-slice math of the UI frames (frames.ts): which piece of a frame in the atlas goes where
// in a box, in logical units. Pure, so it is tested without Pixi.

/** A frame of the atlas: its rectangle and its 9-slice insets [left, top, right, bottom], in atlas px. */
export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  insets: readonly number[];
}

/** One of the nine pieces: a source rectangle in the atlas and where it lands, in logical units. */
export interface Slice {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * The pieces of `frame` stretched over the box (x, y, w, h). The corners keep their shape at
 * `corner` times their size (the atlas holds `texels` px per logical unit); on a box too small
 * for both corners they shrink together until they meet, never overlapping. Empty pieces are left out.
 */
export function nineSlices(frame: AtlasFrame, texels: number, x: number, y: number, w: number, h: number, corner = 1): Slice[] {
  const [l, t, r, b] = frame.insets;
  const unit = corner / texels;
  const k = Math.min(1, w / ((l + r) * unit), h / ((t + b) * unit));
  const L = l * unit * k;
  const R = r * unit * k;
  const T = t * unit * k;
  const B = b * unit * k;
  const cols = [
    [frame.x, l, x, L],
    [frame.x + l, frame.w - l - r, x + L, w - L - R],
    [frame.x + frame.w - r, r, x + w - R, R],
  ];
  const rows = [
    [frame.y, t, y, T],
    [frame.y + t, frame.h - t - b, y + T, h - T - B],
    [frame.y + frame.h - b, b, y + h - B, B],
  ];
  const out: Slice[] = [];
  for (const [sy, sh, dy, dh] of rows) {
    for (const [sx, sw, dx, dw] of cols) {
      if (sw <= 0 || sh <= 0 || dw <= 1e-6 || dh <= 1e-6) continue;
      out.push({ sx, sy, sw, sh, dx, dy, dw, dh });
    }
  }
  return out;
}

/** A frame's flat centre: margins [left, top, right, bottom] and corner radius, in atlas px. */
export type Inner = readonly number[];

/**
 * Where the flat centre of `frame` (its `inner` margins and corner radius) lands in the box
 * (x, y, w, h), in logical units: scaled as nineSlices scales the corners, so the area stays inside
 * the rim at every size.
 */
export function innerBox(frame: AtlasFrame, inner: Inner, texels: number, x: number, y: number, w: number, h: number,
  corner = 1): { x: number; y: number; w: number; h: number; r: number } {
  const [l, t, r, b] = frame.insets;
  const unit = corner / texels;
  const k = Math.min(1, w / ((l + r) * unit), h / ((t + b) * unit));
  const s = unit * k;
  const [il, it, ir, ib, radius] = inner;
  return { x: x + il * s, y: y + it * s, w: Math.max(0, w - (il + ir) * s), h: Math.max(0, h - (it + ib) * s), r: radius * s };
}
