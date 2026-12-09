import type { Graphics } from 'pixi.js';
import { DANGER, OUTLINE } from './telegraph';

// The night bosses' warning marks (engine night.ts; docs/art-direction.md "Telegraphs"), drawn flat
// on the floor in world units like the other telegraphs: what is about to hurt is a see-through
// danger red with one crisp rim, filling like a timer as the strike nears (`k`, 0..1). The bell's
// toll is a ring with a white inner rim (the safe spot under it shows); its drop a circle; the
// ogre's gale a band with the lee of each standing pillar cut out and rimmed white (the safe
// spots); its pillars a circle while marked, then a block of ice; the puppeteer's leash a string
// to the hero and a faint ring of how far it lets him go. The softshell's lane is telegraph.ts lane.

const WHITE = 0xffffff;
const ICE = 0xcfe8f2;
const ICE_SHADE = 0x8fb4c8;
const STRING = 0xc8b8f0;

const clamp01 = (k: number) => Math.max(0, Math.min(1, k));

/** The toll about to ring round (x, y): hurting between `inner` and `outer`. */
export function tollRing(g: Graphics, x: number, y: number, inner: number, outer: number, k: number): void {
  k = clamp01(k);
  const mid = (inner + outer) / 2;
  const w = outer - inner;
  g.circle(x, y, mid).stroke({ color: DANGER, width: w, alpha: 0.12 });
  // the timer: a band growing out from the inner rim
  if (k > 0) {
    const grown = w * k;
    g.circle(x, y, inner + grown / 2).stroke({ color: DANGER, width: grown, alpha: 0.1 + 0.16 * k });
  }
  g.circle(x, y, outer).stroke({ color: DANGER, width: 6 + 3 * k, alpha: 0.75 + 0.25 * k });
  // the safe spot right under the bell: a white rim
  g.circle(x, y, inner).stroke({ color: WHITE, width: 6, alpha: 0.85 });
  g.circle(x, y, inner).stroke({ color: DANGER, width: 3, alpha: 0.6 });
}

/** A circle about to be struck at (x, y), radius r: the bell's drop, an ice pillar marked. */
export function strikeCircle(g: Graphics, x: number, y: number, r: number, k: number): void {
  k = clamp01(k);
  g.circle(x, y, r).fill({ color: DANGER, alpha: 0.14 });
  if (k > 0) g.circle(x, y, r * k).fill({ color: DANGER, alpha: 0.14 + 0.2 * k });
  g.circle(x, y, r).stroke({ color: DANGER, width: 5 + 2 * k, alpha: 0.75 + 0.25 * k });
}

/** A pillar's lee, for galeBand: from its centre (x, y), r to each side, down the wind. */
export interface Lee {
  x: number;
  y: number;
  r: number;
}

/**
 * The gale about to blow from (x, y) along the unit (ux, uy), `len` long and `half` to each side,
 * with each pillar's lee (from the pillar to the band's end, `r` to each side) cut out and rimmed white.
 */
export function galeBand(g: Graphics, x: number, y: number, ux: number, uy: number, len: number, half: number, lees: readonly Lee[],
  k: number): void {
  k = clamp01(k);
  const px = -uy;
  const py = ux;
  const quad = (a: number, b: number, w0: number, w1: number): number[] => [
    x + ux * a + px * w0,
    y + uy * a + py * w0,
    x + ux * b + px * w0,
    y + uy * b + py * w0,
    x + ux * b + px * w1,
    y + uy * b + py * w1,
    x + ux * a + px * w1,
    y + uy * a + py * w1,
  ];
  const cuts = lees.map((l) => leeQuad(x, y, ux, uy, len, half, l)).filter((q): q is number[] => q !== null);
  const band = quad(0, len, -half, half);
  g.poly(band).fill({ color: DANGER, alpha: 0.13 });
  for (const q of cuts) g.poly(q).cut();
  // the timer: the wind's front running down the band
  if (k > 0) {
    g.poly(quad(0, len * k, -half, half)).fill({ color: DANGER, alpha: 0.08 + 0.16 * k });
    for (const q of cuts) g.poly(q).cut();
  }
  g.poly(band).stroke({ color: DANGER, width: 6 + 3 * k, alpha: 0.75 + 0.25 * k, join: 'round' });
  // the wind's arrows down the middle
  const arm = half * 0.18;
  for (let d = len * 0.2; d < len; d += len * 0.3) {
    const tx = x + ux * d, ty = y + uy * d;
    g.moveTo(tx - ux * arm + px * arm, ty - uy * arm + py * arm).lineTo(tx, ty).lineTo(tx - ux * arm - px * arm, ty - uy * arm - py * arm);
  }
  g.stroke({ color: DANGER, width: 10, alpha: 0.5 + 0.4 * k, cap: 'round', join: 'round' });
  for (const q of cuts) g.poly(q).stroke({ color: WHITE, width: 5, alpha: 0.9, join: 'round' });
}

/** A lee in band coordinates, clipped to the band; null when the pillar stands outside it. */
export function leeQuad(x: number, y: number, ux: number, uy: number, len: number, half: number, l: Lee): number[] | null {
  const rx = l.x - x;
  const ry = l.y - y;
  const along = rx * ux + ry * uy;
  const across = ry * ux - rx * uy;
  if (along >= len || along + l.r <= 0 || Math.abs(across) - l.r >= half) return null;
  const a = Math.max(0, along);
  const w0 = Math.max(-half, across - l.r);
  const w1 = Math.min(half, across + l.r);
  const px = -uy;
  const py = ux;
  return [
    x + ux * a + px * w0,
    y + uy * a + py * w0,
    x + ux * len + px * w0,
    y + uy * len + py * w0,
    x + ux * len + px * w1,
    y + uy * len + py * w1,
    x + ux * a + px * w1,
    y + uy * a + py * w1,
  ];
}

/** A standing ice pillar at (x, y), radius r: a pale block with a hard cel shadow and a thick outline. */
export function icePillar(g: Graphics, x: number, y: number, r: number): void {
  const h = r * 1.9;
  g.ellipse(x, y, r * 1.05, r * 0.45).fill({ color: OUTLINE, alpha: 0.3 });
  g.roundRect(x - r, y - h, r * 2, h, r * 0.3).fill(ICE).stroke({ color: OUTLINE, width: 6, join: 'round' });
  // the cel shadow down its right side, and its top face
  g.roundRect(x + r * 0.25, y - h + 6, r * 0.7, h - 10, r * 0.2).fill({ color: ICE_SHADE, alpha: 0.8 });
  g.ellipse(x, y - h, r, r * 0.4).fill(WHITE).stroke({ color: OUTLINE, width: 5 });
}

/** The puppeteer's leash from (x, y) to the hero at (hx, hy), and the ring of `reach` it holds him in. */
export function leash(g: Graphics, x: number, y: number, hx: number, hy: number, reach: number, k: number): void {
  k = clamp01(k);
  g.circle(x, y, reach).stroke({ color: DANGER, width: 4, alpha: 0.35 });
  // the string sags a little and tightens as it pulls
  const mx = (x + hx) / 2;
  const my = (y + hy) / 2 + 40 * (1 - k);
  g.moveTo(x, y - 160).quadraticCurveTo(mx, my - 80, hx, hy - 60);
  g.stroke({ color: OUTLINE, width: 9, alpha: 0.6, cap: 'round' });
  g.moveTo(x, y - 160).quadraticCurveTo(mx, my - 80, hx, hy - 60);
  g.stroke({ color: STRING, width: 4, alpha: 0.95, cap: 'round' });
}
