import { Graphics } from 'pixi.js';
import { sheenPoly } from './hudMotion';
import { COLORS } from './widgets';

// What a level-up card wears beyond its text (cardPanel.ts): a band of its kind's colour behind
// the icon, a strip behind its name, and the gold sheen that sweeps an evolution card. Flat colours only: the card frames are reskinned later, these stay as tints.

/** The width of the coloured band down the card's left, behind the icon disc. */
const BAND_W = 244;
const INSET = 12;

/**
 * The band behind the icon and the strip behind the name row (its text starting at `nameX`, its
 * middle at `nameY`), both a soft tint of the kind's colour over the card panel.
 */
export function cardBands(color: number, w: number, h: number, nameX: number, nameY: number): Graphics {
  const left = -w / 2 + INSET;
  return new Graphics()
    .roundRect(left, -h / 2 + INSET, BAND_W, h - 2 * INSET, 18).fill({ color, alpha: 0.26 })
    .roundRect(nameX - 18, nameY - 40, w / 2 - INSET - nameX + 18, 80, 16).fill({ color, alpha: 0.3 });
}

/** The gold sheen over an evolution card w x h; `update` takes seconds since the card lit up (null hides it). */
export function cardSheen(w: number, h: number): { view: Graphics; update(t: number | null): void } {
  const view = new Graphics();
  view.blendMode = 'add';
  let shown = false;
  return {
    view,
    update(t) {
      const pts = t === null ? null : sheenPoly(t, w, h, 16);
      if (!pts && !shown) return;
      view.clear();
      shown = !!pts;
      if (pts) view.poly(pts).fill({ color: COLORS.gold, alpha: 0.32 });
    },
  };
}
