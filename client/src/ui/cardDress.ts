import { Graphics } from 'pixi.js';
import type { CardKind } from '@hk/engine';
import { THEME } from '../theme';
import { sheenPoly } from './hudMotion';
import { RIBBON, TEMPLE } from './palette';
import { COLORS } from './widgets';

// What a level-up card wears beyond its text (cardPanel.ts). The monk's card is a talisman slip
// (docs/art-direction.md): paper with a faint fibre, a red ink double border with key corners, and
// its kind's ribbon hanging down behind the icon; its text is ink. The corgi's keeps the dark
// framed panel with a band of its kind's colour behind the icon and a strip behind its name. An
// evolution card of either wears the gold sheen that sweeps it.

/** The monk's cards are paper; the corgi's stay as they were (docs/reskin.md "Frozen"). */
export const PAPER_CARDS = THEME !== 'corgi';

/** A paper card's text colours: the name and lines, a level step's tag, a new item's tag. */
export const CARD_INK = PAPER_CARDS
  ? { text: TEMPLE.ink, tag: TEMPLE.inkMuted, fresh: TEMPLE.vermilion }
  : { text: COLORS.text, tag: COLORS.dim, fresh: COLORS.saffron };

/** The ribbon's width, and how far in from the card's left its middle hangs (the icon disc's middle). */
const RIBBON_W = 132;
/** The red ink border's inset from the card's edge, and the thin inner rule's. */
const INK_IN = 18;
const RULE_IN = 30;
/** The key motif's arm in each corner of the inner rule. */
const KEY = 26;

/** A small deterministic sequence for the fibre, so a card looks the same on every draw. */
function fibreRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * A paper card w x h centred on its origin: shadow, the slip with its outline, the fibre, the kind's
 * red ink border, and the kind's ribbon hanging over it from the top edge at `ribbonX` to a notched
 * tail. An evolution is lit paper. Its hit area is the slip (a Graphics fill).
 */
export function paperFace(kind: CardKind, w: number, h: number, radius: number, ribbonX: number): Graphics {
  const g = new Graphics()
    .roundRect(-w / 2, -h / 2 + 12, w, h, radius).fill({ color: 0x000000, alpha: 0.45 })
    .roundRect(-w / 2, -h / 2, w, h, radius).fill(kind === 'evolve' ? TEMPLE.paperLit : TEMPLE.paper);
  // the fibre: thin aged streaks across the slip, never more than a few percent off the paper
  const rnd = fibreRandom(w * 7919 + h * 104729 + kind.length);
  for (let i = 0; i < Math.round(h / 22); i++) {
    const y = -h / 2 + 20 + rnd() * (h - 40);
    const x = -w / 2 + 24 + rnd() * w * 0.5;
    g.moveTo(x, y).bezierCurveTo(x + w * 0.15, y - 3, x + w * 0.3, y + 3, x + w * (0.2 + rnd() * 0.25), y + (rnd() - 0.5) * 6);
  }
  g.stroke({ color: TEMPLE.paperAged, width: 3, alpha: 0.55 });
  // a little darker towards the edges, as handled paper is
  g.roundRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, Math.max(4, radius - 6)).stroke({ color: TEMPLE.paperAged, width: 16, alpha: 0.5 });
  // the red ink border: a bold rule, a thin one inside it, a key in each of the thin one's corners
  const ink = TEMPLE.vermilion;
  g.roundRect(-w / 2 + INK_IN, -h / 2 + INK_IN, w - 2 * INK_IN, h - 2 * INK_IN, Math.max(4, radius - INK_IN / 2))
    .stroke({ color: ink, width: 5 });
  g.rect(-w / 2 + RULE_IN, -h / 2 + RULE_IN, w - 2 * RULE_IN, h - 2 * RULE_IN).stroke({ color: ink, width: 2, alpha: 0.8 });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = sx * (w / 2 - RULE_IN);
      const y = sy * (h / 2 - RULE_IN);
      // a square hook turning inward: along the edge, in, back, and down again
      g.moveTo(x - sx * KEY, y).lineTo(x - sx * KEY, y - sy * KEY).lineTo(x - sx * KEY * 0.35, y - sy * KEY)
        .lineTo(x - sx * KEY * 0.35, y - sy * KEY * 0.45).lineTo(x - sx * KEY * 0.65, y - sy * KEY * 0.45);
    }
  }
  g.stroke({ color: ink, width: 4, cap: 'square', join: 'miter' });
  // the ribbon, over the border: from the top edge down to a notched tail above the bottom border
  const rl = ribbonX - RIBBON_W / 2;
  const rr = ribbonX + RIBBON_W / 2;
  const top = -h / 2;
  const tail = h / 2 - INK_IN - 18;
  const notch = 34;
  const ribbon = [rl, top, rr, top, rr, tail, ribbonX, tail - notch, rl, tail];
  g.poly(ribbon).fill(RIBBON[kind]);
  g.rect(rl + 14, top, 10, tail - top - 8).rect(rr - 24, top, 10, tail - top - 8).fill({ color: 0xffffff, alpha: 0.18 });
  g.poly(ribbon).stroke({ color: TEMPLE.outline, width: 5, join: 'round' });
  // the outline last, over the ribbon's top end
  g.roundRect(-w / 2, -h / 2, w, h, radius).stroke({ color: TEMPLE.outline, width: 8 });
  return g;
}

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
