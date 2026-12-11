import { Graphics } from 'pixi.js';
import { mixColor, TEMPLE } from '../widgets/palette';

// The title screen's temple far off on the horizon, one flat silhouette a little darker than the sky:
// halls on stone podiums under deep, concave roofs whose eaves sweep up at the tips, ridge tails at
// both ends of each ridge, and a pagoda of shrinking tiers under a ringed spire. No wall shows as a
// plain box: the roofs overhang them and the podium steps out under them.

const HALL = mixColor(TEMPLE.nightDeep, 0x000000, 0.25);
const LIT = { color: TEMPLE.goldLeaf, alpha: 0.5 };

/**
 * A roof whose eave line is at `y`, `w` across from tip to tip, rising `h` to its ridge: the bottom
 * edge sweeps up `curl` at both tips and the slopes curve in, so it reads as a temple roof, not a lid.
 */
function roof(g: Graphics, cx: number, y: number, w: number, h: number, curl: number): void {
  const half = w / 2;
  const ridge = w * 0.2;
  g.moveTo(cx - half, y - curl)
    .quadraticCurveTo(cx - half * 0.82, y + 2, cx - half * 0.62, y)
    .lineTo(cx + half * 0.62, y)
    .quadraticCurveTo(cx + half * 0.82, y + 2, cx + half, y - curl)
    .quadraticCurveTo(cx + ridge * 1.7, y - h * 0.3, cx + ridge, y - h)
    .lineTo(cx - ridge, y - h)
    .quadraticCurveTo(cx - ridge * 1.7, y - h * 0.3, cx - half, y - curl)
    .fill(HALL);
  // the ridge tails, curling up and in at both ends
  const t = h * 0.55;
  for (const s of [-1, 1]) {
    const x = cx + s * ridge;
    g.poly([x, y - h + 2, x + s * t * 0.25, y - h - t * 0.9, x - s * t * 0.2, y - h - t * 0.55, x - s * t * 0.35, y - h + 2])
      .fill(HALL);
  }
  g.rect(cx - ridge, y - h - 6, ridge * 2, 8).fill(HALL);
}

/**
 * A hall at `cx` on the horizon `base`, `w` across its lower roof, its wall `wallH` tall; two roofs
 * when `tiers` is 2. A warm door glows under the lower eave: someone is still up.
 */
export function hall(cx: number, base: number, w: number, wallH: number, tiers: 1 | 2): Graphics {
  const g = new Graphics();
  // the podium, stepping out under the hall, with its stair
  const pod = Math.max(14, wallH * 0.16);
  g.rect(cx - w * 0.44, base - pod, w * 0.88, pod + 2).fill(HALL);
  g.rect(cx - w * 0.4, base - pod * 1.6, w * 0.8, pod * 0.7).fill(HALL);
  const top = base - pod * 1.5;
  g.rect(cx - w * 0.32, top - wallH, w * 0.64, wallH + 2).fill(HALL);
  const doorW = w * 0.09;
  g.roundRect(cx - doorW / 2, top - wallH * 0.62, doorW, wallH * 0.62, doorW * 0.2).fill(LIT);
  for (const s of [-1, 1]) g.circle(cx + s * w * 0.19, top - wallH * 0.55, Math.max(3, w * 0.018)).fill(LIT);
  const roofH = w * 0.16;
  roof(g, cx, top - wallH + 4, w, roofH, w * 0.06);
  if (tiers === 2) {
    const upW = w * 0.62;
    const band = wallH * 0.42;
    const upBase = top - wallH - roofH * 0.55;
    g.rect(cx - upW * 0.32, upBase - band, upW * 0.64, band + 4).fill(HALL);
    roof(g, cx, upBase - band + 4, upW, upW * 0.2, upW * 0.07);
  }
  return g;
}

/** A pagoda at `cx` on the horizon `base`: `tiers` roofs shrinking upward, `w` across the lowest, a ringed spire on top. */
export function pagoda(cx: number, base: number, w: number, tiers: number): Graphics {
  const g = new Graphics();
  const pod = w * 0.08;
  g.rect(cx - w * 0.36, base - pod, w * 0.72, pod + 2).fill(HALL);
  let y = base - pod;
  for (let i = 0; i < tiers; i++) {
    const k = 1 - i * 0.14;
    const tw = w * k;
    const story = w * (i === 0 ? 0.42 : 0.24) * k;
    g.rect(cx - tw * 0.28, y - story, tw * 0.56, story + 4).fill(HALL);
    if (i === 0) g.roundRect(cx - tw * 0.05, y - story * 0.7, tw * 0.1, story * 0.7, tw * 0.03).fill(LIT);
    y -= story;
    roof(g, cx, y + 3, tw, tw * 0.14, tw * 0.07);
    y -= tw * 0.12;
  }
  // the spire: a mast with rings and a pearl
  const mast = w * 0.5;
  g.rect(cx - 3, y - mast, 6, mast + 4).fill(HALL);
  for (let r = 0; r < 4; r++) g.ellipse(cx, y - mast * (0.25 + r * 0.17), w * 0.07 * (1 - r * 0.15), 5).fill(HALL);
  g.circle(cx, y - mast - 8, 9).fill(HALL);
  return g;
}
