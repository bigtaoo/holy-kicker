import type { MonkId } from '@hk/engine';
import ROBES from './robes.json';

// A robe dye (meta/dyes.ts) recolours the monk's robe in his own atlas when the rig loads
// (dyedRig.ts), so no dyed art ships. robes.json says, per monk, which atlas images are cloth and
// which of their pixels are robe (a hue window, a saturation window, a lowest value: the skin,
// beads, belt and knots stay as drawn), and the robe's two luminance levels, its lit cloth and its
// cel shadow; per dye, its lit and its shadow colour. Each robe pixel's luminance maps onto the
// dye's two colours, so the shading, the outline's anti-aliasing and the fabric folds survive.
// tools/robes.py mirrors this to measure the levels and draw a sheet of every dye on every monk.
// Pure: no Pixi, no browser.

export interface RobeRule {
  /** The atlas images (skeleton.json `images`) that hold robe cloth. */
  parts: string[];
  /** Hue window in degrees; its end may pass 360 for a red robe (the hues below its start wrap round). */
  hue: number[];
  /** Saturation window, 0..1. */
  sat: number[];
  /** The lowest HSV value of a robe pixel, 0..1; below it the outline, faded in over 0.08. */
  val: number;
  /** The luminance of the robe's lit cloth and of its cel shadow, 0..1. */
  base: number;
  shade: number;
}

export type Rgb = [number, number, number];

const TABLE = ROBES as { monks: Record<string, RobeRule>; dyes: Record<string, string[]> };

/** How over the window's edge a pixel's value fades in (as tools/robes.py). */
const FADE = 0.08;
/** How far past the lit cloth a highlight goes toward white, of what is left, at most. */
const SHEEN = 0.6;

export function robeRule(monk: MonkId): RobeRule | null {
  return TABLE.monks[monk] ?? null;
}

/** A dye's lit and shadow colour, 0..1 per channel, or null for a dye the table does not draw. */
export function dyeColours(id: string): [Rgb, Rgb] | null {
  const c = TABLE.dyes[id];
  return c ? [hexRgb(c[0]), hexRgb(c[1])] : null;
}

export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

export function luma(r: number, g: number, b: number): number {
  return r * 0.299 + g * 0.587 + b * 0.114;
}

/** 0..1: how much of the pixel (r, g, b in 0..1) is robe cloth under `rule`. */
export function robeWeight(r: number, g: number, b: number, rule: RobeRule): number {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const s = max === 0 ? 0 : d / max;
  if (s < rule.sat[0] || s > rule.sat[1]) return 0;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  if (h < rule.hue[0]) h += 360;
  if (h > rule.hue[1]) return 0;
  return Math.min(1, Math.max(0, (max - rule.val) / FADE));
}

/** The dyed colour of a robe pixel of luminance `l`: its shadow at the robe's shadow, its lit colour at the lit cloth. */
export function dyedColour(l: number, rule: RobeRule, lit: Rgb, shadow: Rgb): Rgb {
  const t = (l - rule.shade) / (rule.base - rule.shade);
  if (t <= 0) {
    const k = Math.min(1, Math.max(0, l / rule.shade));
    return [shadow[0] * k, shadow[1] * k, shadow[2] * k];
  }
  if (t <= 1) return [0, 1, 2].map((i) => shadow[i] + (lit[i] - shadow[i]) * t) as Rgb;
  const k = Math.min(SHEEN, (t - 1) * 0.5);
  return [0, 1, 2].map((i) => lit[i] + (1 - lit[i]) * k) as Rgb;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Dyes the robe in `px`, an RGBA atlas `width` pixels wide, in place: only inside `rects` (the
 * rule's parts), each pixel mixed toward its dyed colour by how much of it is robe. Unpremultiplied
 * colour, as a 2D canvas's getImageData gives.
 */
export function dyeAtlas(px: Uint8ClampedArray, width: number, rects: readonly Rect[], rule: RobeRule, lit: Rgb, shadow: Rgb): void {
  for (const f of rects) {
    for (let y = f.y; y < f.y + f.h; y++) {
      for (let i = (y * width + f.x) * 4, end = i + f.w * 4; i < end; i += 4) {
        if (px[i + 3] === 0) continue;
        const r = px[i] / 255;
        const g = px[i + 1] / 255;
        const b = px[i + 2] / 255;
        const w = robeWeight(r, g, b, rule);
        if (w === 0) continue;
        const c = dyedColour(luma(r, g, b), rule, lit, shadow);
        px[i] = (r + (c[0] - r) * w) * 255;
        px[i + 1] = (g + (c[1] - g) * w) * 255;
        px[i + 2] = (b + (c[2] - b) * w) * 255;
      }
    }
  }
}

/** The rects of `rule`'s parts among a skeleton's images (a part the rig lacks is skipped). */
export function robeRects(images: Readonly<Record<string, Rect>>, rule: RobeRule): Rect[] {
  return rule.parts.flatMap((name) => (images[name] ? [images[name]] : []));
}
