import type { Graphics } from 'pixi.js';
import { dangerColor, dangerShapes, onVision, vision } from '../ui/layout/vision';

// The warning marks the newer mobs lay on the ground (docs/art-direction.md "Telegraphs"): what is
// about to hurt is a decal printed flat on the floor, a see-through danger red with one crisp rim
// (a soul hook's throw, a night crow's dive, the way an eye pillar's beam sweeps); what hurts now
// glows (the beam itself, a neon ray); the enemies' own magic is their cold violet (a drum's beat).
// A hook pulling is a ghostly chain with a hook head. Each draws on the Graphics it is given; the
// callers clear it every frame. Under a colour-blind palette (docs/design.md "Accessibility") the
// red turns to that palette's danger colour and the decals carry stripes as well.

export const OUTLINE = 0x140c18;
/** The danger colour in force: red, or the colour vision's own (it follows the settings). */
export let DANGER = dangerColor(vision());
let shapes = dangerShapes(vision());
onVision((v) => {
  DANGER = dangerColor(v);
  shapes = dangerShapes(v);
});
const VIOLET = 0xb04cff;
const SOUL = 0xc8a8ff;
const HOT = 0xfff2f4;

/**
 * The points of a capsule round the segment (x0, y0)–(x1, y1), `r` to each side and round at both
 * ends (a circle when the two meet).
 */
function capsule(x0: number, y0: number, x1: number, y1: number, r: number): number[] {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const out: number[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const b = a + Math.PI / 2 + (i / n) * Math.PI;
    out.push(x0 + Math.cos(b) * r, y0 + Math.sin(b) * r);
  }
  for (let i = 0; i <= n; i++) {
    const b = a - Math.PI / 2 + (i / n) * Math.PI;
    out.push(x1 + Math.cos(b) * r, y1 + Math.sin(b) * r);
  }
  return out;
}

/**
 * A lane about to be crossed, printed flat on the floor: from (x, y) along the unit (ux, uy) for
 * `len` world units and `half` to each side, `k` (0..1) of the way to the strike. A see-through red
 * capsule with one crisp red rim, a stronger fill growing from the mob end like a timer, and an
 * icon near the far end: a hook (`icon` 'hook', a throw that pulls) or an arrow (a charge).
 */
export function lane(g: Graphics, x: number, y: number, ux: number, uy: number, len: number, half: number, k: number,
  icon: 'hook' | 'arrow'): void {
  k = Math.max(0, Math.min(1, k));
  // it starts just under the mob's feet, a decal it stands on
  const start = Math.min(half * 0.3, len * 0.1);
  const r = half;
  // the centre line runs a cap short of each end, so the round caps end where the lane does
  const reach = Math.max(0, len - start - 2 * r);
  const p0x = x + ux * (start + r), p0y = y + uy * (start + r);
  const p1x = p0x + ux * reach, p1y = p0y + uy * reach;
  const shape = capsule(p0x, p0y, p1x, p1y, r);
  g.poly(shape).fill({ color: DANGER, alpha: 0.14 });
  if (k > 0) {
    const fx = p0x + ux * reach * k, fy = p0y + uy * reach * k;
    g.poly(capsule(p0x, p0y, fx, fy, r)).fill({ color: DANGER, alpha: 0.12 + 0.2 * k });
  }
  if (shapes) hatch(g, p0x, p0y, ux, uy, reach, r);
  // the rim firms up as the strike nears
  g.poly(shape).stroke({ color: DANGER, width: 5 + 2 * k, alpha: 0.75 + 0.25 * k, join: 'round' });
  const ix = p1x - ux * r * 0.1, iy = p1y - uy * r * 0.1;
  if (icon === 'hook') {
    const hs = r / 32;
    hookPath(g, ix - 13 * hs, iy + 2.5 * hs, 0, -1, hs);
    g.stroke({ color: DANGER, width: Math.max(8, r * 0.3), alpha: 0.6 + 0.4 * k, cap: 'round', join: 'round' });
  } else {
    const arm = r * 0.7, depth = r * 0.55;
    const tx = ix + ux * depth * 0.5, ty = iy + uy * depth * 0.5;
    const bx = ix - ux * depth * 0.5, by = iy - uy * depth * 0.5;
    g.moveTo(bx - uy * arm, by + ux * arm).lineTo(tx, ty).lineTo(bx + uy * arm, by - ux * arm);
    g.stroke({ color: DANGER, width: Math.max(7, r * 0.3), alpha: 0.6 + 0.4 * k, cap: 'round', join: 'round' });
  }
}

/**
 * Slanted stripes across a lane from (x, y) along the unit (ux, uy) for `len`, `r` to each side: the shape
 * cue that does not lean on colour.
 */
function hatch(g: Graphics, x: number, y: number, ux: number, uy: number, len: number, r: number): void {
  const pitch = Math.max(26, r * 0.55);
  const w = r * 0.7, lean = r * 0.35;
  for (let d = -r * 0.5; d <= len + r * 0.5; d += pitch) {
    const cx = x + ux * d, cy = y + uy * d;
    g.moveTo(cx - uy * w - ux * lean, cy + ux * w - uy * lean).lineTo(cx + uy * w + ux * lean, cy - ux * w + uy * lean);
  }
  g.stroke({ color: DANGER, width: 5, alpha: 0.55, cap: 'round' });
}

/** A ring of `n` points round (cx, cy), `rx` along the angle `a` and `ry` across it. */
function ellipsePoints(cx: number, cy: number, rx: number, ry: number, a: number, n: number): number[] {
  const c = Math.cos(a), s = Math.sin(a);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const lx = Math.cos(t) * rx, ly = Math.sin(t) * ry;
    out.push(cx + lx * c - ly * s, cy + lx * s + ly * c);
  }
  return out;
}

/**
 * A soul chain from (x0, y0) to (x1, y1): a red glow along it, then links that turn face on and edge
 * on in turn, violet with a dark outline; `head` puts a hook's head at the far end, biting.
 */
export function soulChain(g: Graphics, x0: number, y0: number, x1: number, y1: number, head: boolean): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  const a = Math.atan2(uy, ux);
  g.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: DANGER, width: 34, alpha: 0.22, cap: 'round' });
  g.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: DANGER, width: 20, alpha: 0.35, cap: 'round' });
  const pitch = 30;
  const n = Math.max(2, Math.floor(len / pitch));
  // edge-on links first, so the face-on ones lie over their ends
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      if (i % 2 !== pass) continue;
      const q = (i + 0.5) / n;
      const cx = x0 + (x1 - x0) * q, cy = y0 + (y1 - y0) * q;
      if (pass === 0) {
        const h = pitch * 0.62;
        g.moveTo(cx - ux * h, cy - uy * h).lineTo(cx + ux * h, cy + uy * h).stroke({ color: OUTLINE, width: 13, cap: 'round' });
        g.moveTo(cx - ux * h, cy - uy * h).lineTo(cx + ux * h, cy + uy * h).stroke({ color: SOUL, width: 6, cap: 'round' });
      } else {
        const ring = ellipsePoints(cx, cy, pitch * 0.62, 11, a, 14);
        g.poly(ring).stroke({ color: OUTLINE, width: 10 });
        g.poly(ring).stroke({ color: SOUL, width: 4.5 });
      }
    }
  }
  if (head) hookHead(g, x1, y1, -ux, -uy);
}

/**
 * A hook's outline onto the path of `g`, to be stroked: its origin at (x, y) (the box it fills runs
 * 0..26 across and -22..17 along, times `size`), the shank pointing along the unit (ux, uy).
 */
function hookPath(g: Graphics, x: number, y: number, ux: number, uy: number, size: number): void {
  // drawn upright (the shank up) and turned to lie along (ux, uy)
  const t = Math.atan2(uy, ux) + Math.PI / 2;
  const c = Math.cos(t), s = Math.sin(t);
  const pts: number[] = [0, -22];
  // the bend: round under the end of the shank and up to the point
  for (let i = 0; i <= 10; i++) {
    const b = Math.PI - (i / 10) * Math.PI;
    pts.push(13 + Math.cos(b) * 13, 4 + Math.sin(b) * 13);
  }
  pts.push(26, -10);
  const world = (lx: number, ly: number): [number, number] => [x + (lx * c - ly * s) * size, y + (lx * s + ly * c) * size];
  g.moveTo(...world(pts[0], pts[1]));
  for (let i = 2; i < pts.length; i += 2) g.lineTo(...world(pts[i], pts[i + 1]));
  // the barb
  g.moveTo(...world(26, -10)).lineTo(...world(17, -3));
}

/** The hook's head, its shank pointing along the unit (ux, uy) back up the chain from (x, y). */
function hookHead(g: Graphics, x: number, y: number, ux: number, uy: number): void {
  const size = 1.8;
  hookPath(g, x, y, ux, uy, size);
  g.stroke({ color: OUTLINE, width: 17, cap: 'round', join: 'round' });
  hookPath(g, x, y, ux, uy, size);
  g.stroke({ color: DANGER, width: 9, cap: 'round', join: 'round' });
  hookPath(g, x, y, ux, uy, size);
  g.stroke({ color: HOT, width: 2.5, alpha: 0.8, cap: 'round', join: 'round' });
}

/**
 * An eye pillar's beam from its eye at (ex, ey) to the ground at (gx, gy), hurting `half` to each
 * side, `flicker` near 1: a neon ray (a cold violet glow, a red body, a white-hot core) with a flare
 * at the eye and a splash where it lands, and, flat on the floor round its foot (fx, fy), a faint
 * red fan the way it sweeps (`turn` 1 or -1, the beam's angle `a` growing with it).
 */
export function eyeBeam(
  g: Graphics,
  ex: number,
  ey: number,
  gx: number,
  gy: number,
  half: number,
  fx: number,
  fy: number,
  a: number,
  turn: number,
  flicker: number,
): void {
  const len = Math.hypot(gx - ex, gy - ey);
  if (len < 1) return;
  // the fan it is about to cross, printed on the floor like a lane
  const reach = Math.hypot(gx - fx, gy - fy);
  const fan: number[] = [fx, fy];
  for (let i = 0; i <= 8; i++) {
    const b = a + turn * 0.4 * (i / 8);
    fan.push(fx + Math.cos(b) * reach, fy + Math.sin(b) * reach);
  }
  g.poly(fan).fill({ color: DANGER, alpha: 0.1 });
  if (shapes) {
    // stripes fanning out across it
    for (let i = 1; i < 8; i += 2) {
      const b = a + turn * 0.4 * (i / 8);
      g.moveTo(fx + Math.cos(b) * reach * 0.2, fy + Math.sin(b) * reach * 0.2).lineTo(fx + Math.cos(b) * reach, fy + Math.sin(b) * reach);
    }
    g.stroke({ color: DANGER, width: 5, alpha: 0.5, cap: 'round' });
  }
  const ray = (width: number, color: number, alpha: number): void => {
    g.moveTo(ex, ey).lineTo(gx, gy).stroke({ color, width, alpha, cap: 'round' });
  };
  ray(half * 3.4, VIOLET, 0.12);
  ray(half * 2.4, VIOLET, 0.25);
  ray(half * 1.6, DANGER, 1);
  ray(half * 0.65 * flicker, HOT, 1);
  // the splash where it lands, lying flat
  const r = half * 1.3 * flicker;
  g.ellipse(gx, gy, r * 1.5, r * 0.75).fill({ color: VIOLET, alpha: 0.25 });
  g.ellipse(gx, gy, r, r * 0.5).fill({ color: DANGER });
  g.ellipse(gx, gy, r * 0.55, r * 0.28).fill({ color: HOT });
  sparks(g, gx, gy, r, flicker * 7, 5);
  // the flare at the eye
  g.circle(ex, ey, half * 1.4 * flicker).fill({ color: VIOLET, alpha: 0.3 });
  g.circle(ex, ey, half * 0.95).fill({ color: DANGER });
  g.circle(ex, ey, half * 0.55 * flicker).fill({ color: HOT });
  sparks(g, ex, ey, half * 1.1, -flicker * 5, 6);
}

/** `n` short white-hot spikes flying out of (x, y) from `r` off, turned by `spin`. */
function sparks(g: Graphics, x: number, y: number, r: number, spin: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const b = (i / n) * Math.PI * 2 + spin;
    const c = Math.cos(b), s = Math.sin(b);
    g.moveTo(x + c * r, y + s * r).lineTo(x + c * (r + 22), y + s * (r + 22));
  }
  g.stroke({ color: HOT, width: 4, cap: 'round' });
}

/** A drum's beat at (x, y), `q` (0..1) of the way through: a violet ring flat on the floor running out to `r`, fading. */
export function beatRing(g: Graphics, x: number, y: number, r: number, q: number): void {
  q = Math.max(0, Math.min(1, q));
  const e = 1 - (1 - q) * (1 - q);
  const rr = r * (0.15 + 0.85 * e);
  const flat = 0.45;
  const fade = 1 - q;
  g.ellipse(x, y, rr, rr * flat).fill({ color: VIOLET, alpha: 0.16 * fade });
  g.ellipse(x, y, rr, rr * flat).stroke({ color: VIOLET, width: 14, alpha: 0.3 * fade });
  g.ellipse(x, y, rr, rr * flat).stroke({ color: SOUL, width: 5, alpha: fade });
}

/**
 * A round spot about to be struck, printed flat on the floor: a see-through red disc of `r` round
 * (x, y) with one crisp rim, a stronger fill growing out from the middle like a timer as `k` (0..1)
 * runs to the strike (a mask's spot, a blast, gas welling up, a vent about to erupt).
 */
export function disc(g: Graphics, x: number, y: number, r: number, k: number): void {
  k = Math.max(0, Math.min(1, k));
  g.circle(x, y, r).fill({ color: DANGER, alpha: 0.12 });
  if (k > 0) g.circle(x, y, r * k).fill({ color: DANGER, alpha: 0.12 + 0.2 * k });
  if (shapes) {
    // slanted chords across it
    const pitch = Math.max(26, r * 0.28);
    for (let d = -r + pitch / 2; d < r; d += pitch) {
      const h = Math.sqrt(r * r - d * d) * 0.85;
      const c = Math.SQRT1_2;
      g.moveTo(x + (d - h) * c, y + (d + h) * c).lineTo(x + (d + h) * c, y + (d - h) * c);
    }
    g.stroke({ color: DANGER, width: 5, alpha: 0.5, cap: 'round' });
  }
  g.circle(x, y, r).stroke({ color: DANGER, width: 5 + 2 * k, alpha: 0.75 + 0.25 * k });
}
