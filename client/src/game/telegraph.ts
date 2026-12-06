import type { Graphics } from 'pixi.js';

// The warning marks the newer mobs lay on the ground, in one sticker style (docs/art-direction.md:
// a thick dark outline, flat fills, the danger red on what hurts, the enemies' cold violet on their
// own magic): a lane of chevrons inside a dashed frame for a line about to be crossed (a soul hook's
// throw, a night crow's dive), a ghostly chain with a hook head for a hook pulling, an eye pillar's
// beam with its scorch and the way it sweeps, and a drum's beat as a hard ring. Each draws on the
// Graphics it is given; the callers clear it every frame.

export const OUTLINE = 0x140c18;
export const DANGER = 0xff2a2a;
const VIOLET = 0xb04cff;
const SOUL = 0xc8a8ff;
const HOT = 0xfff2f4;
const EMBER = 0xffc861;

const DASH = 26;
const GAP = 16;

/** Dashes along the segment (x0, y0)–(x1, y1) onto the path of `g`, to be stroked. */
function dashes(g: Graphics, x0: number, y0: number, x1: number, y1: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  for (let s = 0; s < len; s += DASH + GAP) {
    const e = Math.min(len, s + DASH);
    g.moveTo(x0 + ux * s, y0 + uy * s).lineTo(x0 + ux * e, y0 + uy * e);
  }
}

/**
 * A lane about to be crossed, from (x, y) along the unit (ux, uy) for `len` world units and `half`
 * to each side, `k` (0..1) of the way to the strike: a dashed red frame with a faint floor, chevrons
 * pointing toward the mob (`toward`, a pull) or away from it (a charge), lighting up from the mob
 * outward and drifting the way they point, and a ring where it ends.
 */
export function lane(g: Graphics, x: number, y: number, ux: number, uy: number, len: number, half: number, k: number, toward: boolean): void {
  k = Math.max(0, Math.min(1, k));
  const nx = -uy * half, ny = ux * half;
  const start = Math.min(half, len * 0.2);
  const sx = x + ux * start, sy = y + uy * start;
  const ex = x + ux * len, ey = y + uy * len;
  g.poly([sx + nx, sy + ny, ex + nx, ey + ny, ex - nx, ey - ny, sx - nx, sy - ny]).fill({ color: DANGER, alpha: 0.07 + 0.08 * k });
  // the frame: two long sides and the far end
  dashes(g, sx + nx, sy + ny, ex + nx, ey + ny);
  dashes(g, sx - nx, sy - ny, ex - nx, ey - ny);
  dashes(g, ex + nx, ey + ny, ex - nx, ey - ny);
  g.stroke({ color: OUTLINE, width: 10, alpha: 0.8, cap: 'round' });
  dashes(g, sx + nx, sy + ny, ex + nx, ey + ny);
  dashes(g, sx - nx, sy - ny, ex - nx, ey - ny);
  dashes(g, ex + nx, ey + ny, ex - nx, ey - ny);
  g.stroke({ color: DANGER, width: 5, cap: 'round' });
  // the chevrons: lit up to k of the way out, the rest faint
  const step = half * 1.1;
  const dir = toward ? -1 : 1;
  const dx = ux * dir, dy = uy * dir;
  const arm = half * 0.62, depth = half * 0.42;
  const drift = ((k * 2.5) % 1) * step * dir;
  const span = len - start - step * 0.5;
  const trace = (lit: boolean): void => {
    for (let d = step * 0.5; d < span; d += step) {
      const along = start + d + drift;
      if ((along - start) / (len - start) <= k !== lit) continue;
      const cx = x + ux * along, cy = y + uy * along;
      const tx = cx + dx * depth * 0.5, ty = cy + dy * depth * 0.5;
      const bx = cx - dx * depth * 0.5, by = cy - dy * depth * 0.5;
      const ax = -dy * arm, ay = dx * arm;
      g.moveTo(bx + ax, by + ay).lineTo(tx, ty).lineTo(bx - ax, by - ay);
    }
  };
  // a stroke takes the path it ends, so each layer traces it again
  trace(false);
  g.stroke({ color: DANGER, width: 7, alpha: 0.3, cap: 'round', join: 'round' });
  trace(true);
  g.stroke({ color: OUTLINE, width: 17, cap: 'round', join: 'round' });
  trace(true);
  g.stroke({ color: DANGER, width: 9, cap: 'round', join: 'round' });
  // where it ends: a ring that firms up as the strike nears
  const r = half * 0.55;
  g.circle(ex, ey, r).stroke({ color: OUTLINE, width: 10, alpha: 0.5 + 0.4 * k }).circle(ex, ey, r).stroke({ color: DANGER, width: 5, alpha: 0.5 + 0.5 * k });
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

/** The hook's head, its shank pointing along the unit (ux, uy) back up the chain from (x, y). */
function hookHead(g: Graphics, x: number, y: number, ux: number, uy: number): void {
  // drawn upright (the shank up) and turned to lie along the chain
  const t = Math.atan2(uy, ux) + Math.PI / 2;
  const c = Math.cos(t), s = Math.sin(t);
  const size = 1.8;
  const pts: number[] = [0, -22];
  // the bend: round under the end of the shank and up to the point
  for (let i = 0; i <= 10; i++) {
    const b = Math.PI - (i / 10) * Math.PI;
    pts.push(13 + Math.cos(b) * 13, 4 + Math.sin(b) * 13);
  }
  pts.push(26, -10);
  const world = (i: number): [number, number] => {
    const lx = pts[i] * size, ly = pts[i + 1] * size;
    return [x + lx * c - ly * s, y + lx * s + ly * c];
  };
  const trace = (): void => {
    const [fx, fy] = world(0);
    g.moveTo(fx, fy);
    for (let i = 2; i < pts.length; i += 2) {
      const [px, py] = world(i);
      g.lineTo(px, py);
    }
    // the barb
    const [bx, by] = [17 * size, -3 * size];
    const [tx, ty] = world(pts.length - 2);
    g.moveTo(tx, ty).lineTo(x + bx * c - by * s, y + bx * s + by * c);
  };
  trace();
  g.stroke({ color: OUTLINE, width: 17, cap: 'round', join: 'round' });
  trace();
  g.stroke({ color: DANGER, width: 9, cap: 'round', join: 'round' });
  trace();
  g.stroke({ color: HOT, width: 2.5, alpha: 0.8, cap: 'round', join: 'round' });
}

/**
 * An eye pillar's beam from its eye at (ex, ey) to the ground at (gx, gy), `half` wide at the
 * ground and narrower at the eye: a cold violet glow, a dark outline, a red body and a white-hot
 * core, a scorch where it lands, and a dashed arc ahead on the ground round its foot (fx, fy)
 * the way it sweeps (`turn` 1 or -1, the beam's angle `a` growing with it).
 */
export function eyeBeam(
  g: Graphics, ex: number, ey: number, gx: number, gy: number, half: number,
  fx: number, fy: number, a: number, turn: number, flicker: number,
): void {
  const len = Math.hypot(gx - ex, gy - ey);
  if (len < 1) return;
  const ux = (gx - ex) / len, uy = (gy - ey) / len;
  const taper = (w0: number, w1: number): number[] => [
    ex - uy * w0, ey + ux * w0, gx - uy * w1, gy + ux * w1, gx + uy * w1, gy - ux * w1, ex + uy * w0, ey - ux * w0,
  ];
  // the way it sweeps: an arc a little short of its reach, from the beam ahead, with a head
  const reach = Math.hypot(gx - fx, gy - fy) * 0.9;
  const arc = 0.55 * turn;
  const n = 7;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const b0 = a + arc * (0.12 + (i / n) * 0.8), b1 = a + arc * (0.12 + ((i + 0.6) / n) * 0.8);
      g.moveTo(fx + Math.cos(b0) * reach, fy + Math.sin(b0) * reach).lineTo(fx + Math.cos(b1) * reach, fy + Math.sin(b1) * reach);
    }
    const bt = a + arc * 0.98, bb = a + arc * 0.84;
    const hx = fx + Math.cos(bt) * reach, hy = fy + Math.sin(bt) * reach;
    const kx = fx + Math.cos(bb) * reach, ky = fy + Math.sin(bb) * reach;
    const ox = Math.cos(bb) * 22, oy = Math.sin(bb) * 22;
    g.moveTo(kx + ox, ky + oy).lineTo(hx, hy).lineTo(kx - ox, ky - oy);
    if (pass === 0) g.stroke({ color: OUTLINE, width: 11, alpha: 0.55, cap: 'round', join: 'round' });
    else g.stroke({ color: DANGER, width: 5, alpha: 0.75, cap: 'round', join: 'round' });
  }
  // the scorch under where it lands
  const r = half * 1.25 * flicker;
  g.ellipse(gx, gy, r * 1.3, r * 0.65).fill({ color: OUTLINE, alpha: 0.45 });
  g.poly(taper(half * 1.1, half * 1.7)).fill({ color: VIOLET, alpha: 0.22 });
  g.poly(taper(half * 0.55 + 5, half + 5)).fill({ color: OUTLINE });
  g.poly(taper(half * 0.55, half)).fill({ color: DANGER });
  g.poly(taper(half * 0.2, half * 0.4 * flicker)).fill({ color: HOT });
  // the burn where it lands: red, an ember ring, a white heart, and a few sparks flying off
  g.ellipse(gx, gy, r, r * 0.5).fill({ color: DANGER }).stroke({ color: OUTLINE, width: 5 });
  g.ellipse(gx, gy, r * 0.62, r * 0.31).fill({ color: EMBER });
  g.ellipse(gx, gy, r * 0.32, r * 0.16).fill({ color: HOT });
  for (let i = 0; i < 4; i++) {
    const b = (i / 4) * Math.PI * 2 + flicker * 7;
    const sx = gx + Math.cos(b) * r * 0.9, sy = gy + Math.sin(b) * r * 0.45;
    g.moveTo(sx, sy).lineTo(sx + Math.cos(b) * 18, sy + Math.sin(b) * 9 - 14);
  }
  g.stroke({ color: EMBER, width: 4, cap: 'round' });
}

/** A drum's beat at (x, y), `q` (0..1) of the way through: a hard violet ring running out to `r`, fading. */
export function beatRing(g: Graphics, x: number, y: number, r: number, q: number): void {
  q = Math.max(0, Math.min(1, q));
  const e = 1 - (1 - q) * (1 - q);
  const rr = r * (0.15 + 0.85 * e);
  const flat = 0.45;
  const fade = 1 - q;
  g.ellipse(x, y, rr, rr * flat).fill({ color: VIOLET, alpha: 0.1 * fade });
  g.ellipse(x, y, rr, rr * flat).stroke({ color: OUTLINE, width: 12, alpha: 0.6 * fade });
  g.ellipse(x, y, rr, rr * flat).stroke({ color: VIOLET, width: 6, alpha: fade });
  if (rr > 30) g.ellipse(x, y, rr - 14, (rr - 14) * flat).stroke({ color: SOUL, width: 2.5, alpha: 0.8 * fade });
}
