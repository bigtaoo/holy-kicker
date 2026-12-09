import { Container, Graphics, type Text } from 'pixi.js';
import { TEMPLE } from './palette';
import { swashShape } from './swashShape';

// The ink brush swash under a title (docs/art-direction.md sections 6 and 10): a flat dry-brush
// stroke that wipes in from left to right behind the words. Its ink is lacquer red, not black: the
// swash is part of the warm UI (section 3), a near-black stroke sinks into the night shade behind
// it, and a goldLeaf title on lacquer is the bible's own pairing (section 7). The level-up and shrine
// headings wear it; the wave banner and the results titles can take the same one. swashShape.ts
// holds the geometry and the timing (swashWipe), so this file only draws.

/**
 * The stroke's body sits a little right of its middle (the tail streaks thin out), so it is drawn this share
 * of its length right of the view's origin to sit under a centred title.
 */
const BODY_SHIFT = 0.08;
/** How much longer than the title the stroke runs, and how thick it is, in title heights. */
const OVERHANG = 1.4;
const THICK = 0.8;
/**
 * The stroke sits this share of its thickness below the view's origin, under the lower part of the letters,
 * so their tops rise above it.
 */
const SINK = 0.125;

export interface BrushSwash {
  /** Put at the title's middle, under it (the stroke itself sits a little lower). */
  view: Container;
  /** Draws the stroke wiped in up to `share` (0 nothing, 1 all of it). */
  reveal(share: number): void;
}

/** A swash `len` long and `thick` thick in `color`, at first hidden (reveal draws it). */
export function brushSwash(len: number, thick: number, color: number = TEMPLE.lacquer): BrushSwash {
  const view = new Container();
  const g = new Graphics();
  g.position.set(BODY_SHIFT * len, SINK * thick);
  view.addChild(g);
  let shown = -1;
  const reveal = (share: number) => {
    const s = Math.max(0, Math.min(1, share));
    if (s === shown) return;
    shown = s;
    const { body, strands } = swashShape(len, thick, s);
    g.clear();
    if (body.length) g.poly(body).fill(color);
    for (const p of strands) g.poly(p).fill(color);
  };
  return { view, reveal };
}

/**
 * A swash sized to `title` (a centred label, its scale from fit included), placed under it and
 * kept within `maxLen` centred on it: the shifted stroke reaches (1/2 + BODY_SHIFT) of its length right of the middle.
 */
export function swashUnder(title: Text, maxLen: number, color?: number): BrushSwash {
  const size = title.height;
  const len = Math.min(maxLen / (1 + 2 * BODY_SHIFT), title.width + OVERHANG * size);
  const swash = brushSwash(len, THICK * size, color);
  swash.view.position.set(title.x, title.y);
  return swash;
}
