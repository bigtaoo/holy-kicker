import { Graphics } from 'pixi.js';
import { COLORS } from './colors';
import { eaveShape } from './eaveShape';

// The upturned eave line (docs/art-direction.md section 6; the geometry is eaveShape.ts): a
// lacquer beam with a gold-leaf line along it and the sticker outline round it, its two ends
// sweeping up. Drawn from x 0 to `w`, its flat top at y 0.

export interface EaveOptions {
  /** The tips curl up (the default: a roof's edge over something) or down (hanging under a bar). */
  up?: boolean;
  fill?: number;
  /** The gold line; null for a bare silhouette. */
  trim?: number | null;
  /** The outline's width; 0 for none (a silhouette far off). */
  outline?: number;
}

export function eave(w: number, depth: number, curl: number, o: EaveOptions = {}): Graphics {
  return drawEave(new Graphics(), 0, 0, w, depth, curl, o);
}

/** The eave drawn into `g` with its left end's flat top at (x, y): for a shape that is one Graphics (a panel's frame). */
export function drawEave(g: Graphics, x: number, y: number, w: number, depth: number, curl: number, o: EaveOptions = {}): Graphics {
  const shape = eaveShape(w, depth, curl, o.up ?? true);
  const at = (p: number[]) => p.map((v, i) => v + (i % 2 ? y : x));
  const body = at(shape.body);
  const trim = at(shape.trim);
  g.poly(body).fill(o.fill ?? COLORS.panel);
  const line = o.outline ?? 5;
  if (line > 0) g.poly(body).stroke({ color: COLORS.outline, width: line, join: 'round' });
  const gold = o.trim === undefined ? COLORS.trim : o.trim;
  if (gold !== null && trim.length >= 4) {
    g.moveTo(trim[0]!, trim[1]!);
    for (let i = 2; i < trim.length; i += 2) g.lineTo(trim[i]!, trim[i + 1]!);
    g.stroke({ color: gold, width: Math.max(3, depth * 0.08), cap: 'round', join: 'round' });
  }
  return g;
}
