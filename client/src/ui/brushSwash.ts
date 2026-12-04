import { Container, Graphics, type Text } from 'pixi.js';
import { TEMPLE } from './palette';
import { swashShape } from './swashShape';

// The ink brush swash under a title (docs/art-direction.md sections 6 and 10): a flat dry-brush
// stroke of temple ink that wipes in from left to right behind the words. The level-up and shrine
// headings wear it; the wave banner and the results titles can take the same one. swashShape.ts
// holds the geometry and the timing (swashWipe), so this file only draws.

/** The stroke's body sits a little right of its middle (the tail streaks thin out), so it is drawn this share of its length right of the view's origin to sit under a centred title. */
const BODY_SHIFT = 0.08;
/** How much longer than the title the stroke runs, and how thick it is, in title heights. */
const OVERHANG = 1.4;
const THICK = 1;

export interface BrushSwash {
  /** Put at the title's middle, under it. */
  view: Container;
  /** Draws the stroke wiped in up to `share` (0 nothing, 1 all of it). */
  reveal(share: number): void;
}

/** A swash `len` long and `thick` thick in `color`, at first hidden (reveal draws it). */
export function brushSwash(len: number, thick: number, color: number = TEMPLE.ink): BrushSwash {
  const view = new Container();
  const g = new Graphics();
  g.x = BODY_SHIFT * len;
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

/** A swash sized to `title` (a centred label, its scale from fit included), no longer than `maxLen`, placed under it. */
export function swashUnder(title: Text, maxLen: number, color?: number): BrushSwash {
  const size = title.height;
  const swash = brushSwash(Math.min(maxLen, title.width + OVERHANG * size), THICK * size, color);
  swash.view.position.set(title.x, title.y);
  return swash;
}
