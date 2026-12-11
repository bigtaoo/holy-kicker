import { Graphics } from 'pixi.js';
import { TEMPLE } from '../widgets/palette';

// The tablet a gear slot hangs on (docs/art-direction.md section 7): a lacquer plaque with cut
// corners, a gold-leaf line inside its edge and one hard cel shadow down its right side, the slot's
// badge sitting on its top edge and the item's name and tier on its face. A slot with nothing found
// keeps an unlit plaque, its line bronze-dark: locked is unlit, not grey.

/** The cut corners, the gold line's inset and the cel shadow's width. */
const CUT = 22;
const INSET = 10;
const SHADOW = 16;

/** A chamfered rectangle's points, centred on x = 0, from y0 down to y1, `inset` in from its edge. */
function tablet(w: number, y0: number, y1: number, inset: number): number[] {
  const x = w / 2 - inset;
  const c = CUT - inset * 0.4;
  const t = y0 + inset;
  const b = y1 - inset;
  return [-x + c, t, x - c, t, x, t + c, x, b - c, x - c, b, -x + c, b, -x, b - c, -x, t + c];
}

/** A plaque `w` wide from y0 down to y1 (centred on x = 0); `lit` once its slot has an item. */
export function gearPlaque(w: number, y0: number, y1: number, lit: boolean): Graphics {
  const g = new Graphics();
  g.poly(tablet(w, y0 + 8, y1 + 8, 0)).fill({ color: 0x000000, alpha: 0.3 });
  g.poly(tablet(w, y0, y1, 0)).fill(lit ? TEMPLE.lacquer : TEMPLE.lacquerUnlit).stroke({ color: TEMPLE.outline, width: 6, join: 'round' });
  // the cel shadow: the right edge's strip, cut to the tablet's corners
  const x = w / 2;
  g.poly([x - SHADOW, y0 + CUT * 0.5, x - 3, y0 + CUT, x - 3, y1 - CUT, x - SHADOW, y1 - CUT * 0.5])
    .fill(lit ? TEMPLE.lacquerDeep : TEMPLE.nightDeep);
  g.poly(tablet(w, y0, y1, INSET)).stroke({ color: lit ? TEMPLE.goldLeaf : TEMPLE.inkMuted, width: 3, join: 'round' });
  return g;
}
