import { Container, Graphics } from 'pixi.js';
import { sheenPoly } from './hudMotion';
import { COLORS, panel } from './widgets';

// What a level-up card wears beyond its text (cardPanel.ts): the back it is dealt with, a band of
// its kind's colour behind the icon, a strip behind its name, and the gold sheen that sweeps an
// evolution card. Flat colours only: the card frames are reskinned later, these stay as tints.

/** The width of the coloured band down the card's left, behind the icon disc. */
const BAND_W = 244;
const INSET = 12;

/** A card's back: a panel in its kind's colour with a ring and a diamond, as a deck would have. */
export function cardBack(w: number, h: number, color: number): Container {
  const g = panel(w, h, color);
  const r = Math.min(w, h) * 0.28;
  g.roundRect(-w / 2 + 28, -h / 2 + 28, w - 56, h - 56, 18).stroke({ color: COLORS.outline, width: 5, alpha: 0.5 })
    .circle(0, 0, r).fill({ color: COLORS.outline, alpha: 0.25 }).stroke({ color: COLORS.gold, width: 6 })
    .poly([0, -r * 0.62, r * 0.62, 0, 0, r * 0.62, -r * 0.62, 0]).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 5 });
  return g;
}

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
