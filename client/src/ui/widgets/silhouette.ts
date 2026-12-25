import { ColorMatrixFilter, type Container } from 'pixi.js';

// A picture's moonlit silhouette: its brightness kept, its colours gone, recast between two night
// tones. The theme's look for a thing not found yet (docs/art-direction.md §7, "locked is unlit,
// not grey"): its shape and a hint of its detail show what is still to find, never its colours,
// and no "???" stands in for it.

/** Luminance weights: how much red, green and blue each add to a pixel's brightness. */
const LUMA = [0.3, 0.59, 0.11] as const;

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 0xff) / 255, ((color >> 8) & 0xff) / 255, (color & 0xff) / 255];
}

/** The colour matrix that maps a black pixel to `dark`, a white one to `light` (0xRRGGBB), and keeps its alpha. */
export function silhouetteMatrix(dark: number, light: number): number[] {
  const d = rgb(dark);
  const l = rgb(light);
  const m: number[] = [];
  for (let c = 0; c < 3; c++) m.push(...LUMA.map((w) => w * (l[c] - d[c])), 0, d[c]);
  m.push(0, 0, 0, 1, 0);
  return m;
}

/** One filter per pair of tones, shared by every silhouette in them. */
const filters = new Map<string, ColorMatrixFilter>();

/** Draws `view` as its silhouette between `dark` and `light`; `sharp` at the screen's own resolution, for a large picture. */
export function silhouette(view: Container, dark: number, light: number, sharp = false): void {
  const key = `${dark}:${light}:${sharp}`;
  let f = filters.get(key);
  if (!f) {
    f = new ColorMatrixFilter(sharp ? { resolution: 'inherit' } : {});
    f.matrix = silhouetteMatrix(dark, light) as ColorMatrixFilter['matrix'];
    filters.set(key, f);
  }
  view.filters = [f];
}
