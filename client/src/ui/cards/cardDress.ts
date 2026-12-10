import { Color, FillGradient, Graphics } from 'pixi.js';
import type { CardKind } from '@hk/engine';
import { THEME } from '../../theme';
import { sheenPoly } from '../hud/hudMotion';
import { RIBBON, TEMPLE, mixColor } from '../widgets/palette';
import { COLORS } from '../widgets/colors';

// What a level-up card wears beyond its text (cardPanel.ts). The monk's card is a talisman slip
// (docs/art-direction.md): shaded paper with a faint fibre, an ink red double border with key corners,
// its kind's ribbon hanging down behind the icon on a disc of aged paper; its text is ink. The corgi's
// keeps the dark framed panel with a band of its kind's colour behind the icon and a strip behind its
// name. An evolution card of either wears the gold sheen that sweeps it.

/** The monk's cards are paper; the corgi's stay as they were (docs/reskin.md "Frozen"). */
export const PAPER_CARDS = THEME !== 'corgi';

/** A paper card's text colours: the name and lines, a level step's tag, a new item's tag. */
export const CARD_INK = PAPER_CARDS
  ? { text: TEMPLE.ink, tag: TEMPLE.inkMuted, fresh: TEMPLE.vermilion }
  : { text: COLORS.text, tag: COLORS.dim, fresh: COLORS.saffron };

/** The ribbon's width; it hangs behind the icon disc, its middle at the disc's, framing it above and below. */
const RIBBON_W = 90;
/** The ink red border's inset from the card's edge, and the thin inner rule's. */
const INK_IN = 18;
const RULE_IN = 30;
/** The key motif's arm in each corner of the inner rule, and on a small card (no rule, a smaller key). */
const KEY = 26;
const KEY_SMALL = 17;
/** Below this many screen pixels wide a card is small: a phone's column, a short landscape window's row. */
const SMALL_CARD_PX = 460;
/** The one hard cel shadow the ribbon, the icon disc and the pair badge cast on the paper: its offset and ink. */
const CAST = { x: 6, y: 8, alpha: 0.22 } as const;

/** Whether a card `w` units wide, at `scale` screen pixels per unit, draws the plain border (one rule, small keys). */
export function smallCard(w: number, scale: number): boolean {
  return w * scale < SMALL_CARD_PX;
}

/**
 * The paper's shades, top to foot (docs/art-direction.md "Materials"): lighter where the lamp falls,
 * aged at the foot; an evolution is lit paper. The fibre is a stroke of muted ink this faint, a few
 * percent at most; the corners darken in steps (inset, inner corner radius, alpha of muted ink).
 */
export const PAPER_SHADES = {
  plain: [mixColor(TEMPLE.paper, TEMPLE.paperLit, 0.4), TEMPLE.paper, TEMPLE.paperAged],
  lit: [TEMPLE.paperLit, mixColor(TEMPLE.paperLit, TEMPLE.paper, 0.25), mixColor(TEMPLE.paperLit, TEMPLE.paperAged, 0.5)],
} as const;
export const FIBRE_ALPHA = 0.04;
const CORNER_SHADE: readonly (readonly [number, number, number])[] = [[4, 40, 0.06], [6, 80, 0.05], [8, 130, 0.04]];

/**
 * The paper's gradients and the icon disc's, lighter in its middle: made once, as each is a texture,
 * and shared by every card. A card destroyed with its textures destroys the one it holds too (Pixi
 * empties its stops), so a destroyed one is made again.
 */
const gradients = new Map<string, FillGradient>();
function gradient(key: string, make: () => FillGradient): FillGradient {
  let g = gradients.get(key);
  if (!g || g.colorStops.length === 0) gradients.set(key, g = make());
  return g;
}
const stops = (colours: readonly number[]) => colours.map((c, i) => ({ offset: i / (colours.length - 1), color: new Color(c).toHex() }));
const paperFill = (lit: boolean) => gradient(lit ? 'lit' : 'plain', () => new FillGradient({
  type: 'linear',
  start: { x: 0, y: 0 },
  end: { x: 0, y: 1 },
  colorStops: stops(PAPER_SHADES[lit ? 'lit' : 'plain']),
  textureSpace: 'local',
}));
const discFill = (lit: boolean) => gradient(lit ? 'disc-lit' : 'disc', () => new FillGradient({
  type: 'radial',
  center: { x: 0.5, y: 0.5 },
  innerRadius: 0,
  outerCenter: { x: 0.5, y: 0.5 },
  outerRadius: 0.5,
  textureSpace: 'local',
  colorStops: stops(lit ? [0xffffff, TEMPLE.paperLit] : [mixColor(TEMPLE.paperAged, TEMPLE.paperLit, 0.5), TEMPLE.paperAged]),
}));

/** A small deterministic sequence for the fibre, so a card looks the same on every draw. */
export function fibreRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * A paper card w x h centred on its origin: the slip shading from a lit top to an aged foot with its
 * corners a little darker, the fibre, the ink red border, and the kind's ribbon hanging over it from
 * the top edge at `ribbonX` to a notched tail. An evolution is lit paper. A `small` card keeps one
 * border and smaller keys, so four nested lines never crowd a phone's card. Its hit area is the slip
 * (a Graphics fill); its drop shadow is `cardShadow`, apart, so a tap just below never picks it.
 * The ribbon's tail is at `tail` (y from the card's middle), by default just above the bottom border.
 */
export function paperFace(kind: CardKind, w: number, h: number, radius: number, ribbonX: number, small = false,
  tail = h / 2 - INK_IN - 18): Graphics {
  const g = new Graphics().roundRect(-w / 2, -h / 2, w, h, radius).fill(paperFill(kind === 'evolve'));
  // handled paper: darker towards the corners, in a few quiet steps
  for (const [d, r, alpha] of CORNER_SHADE) {
    g.roundRect(-w / 2, -h / 2, w, h, radius).fill({ color: TEMPLE.inkMuted, alpha })
      .roundRect(-w / 2 + d, -h / 2 + d, w - 2 * d, h - 2 * d, Math.min(r, h / 2 - d)).cut();
  }
  // the fibre: thin streaks across the slip, a few percent darker than the paper under them
  const rnd = fibreRandom(w * 7919 + h * 104729 + kind.length);
  for (let i = 0; i < Math.round(h / 22); i++) {
    const y = -h / 2 + 20 + rnd() * (h - 40);
    const x = -w / 2 + 24 + rnd() * w * 0.5;
    g.moveTo(x, y).bezierCurveTo(x + w * 0.15, y - 3, x + w * 0.3, y + 3, x + w * (0.2 + rnd() * 0.25), y + (rnd() - 0.5) * 6);
  }
  g.stroke({ color: TEMPLE.inkMuted, width: 3, alpha: FIBRE_ALPHA });
  const rl = ribbonX - RIBBON_W / 2;
  const rr = ribbonX + RIBBON_W / 2;
  const top = -h / 2;
  const notch = 26;
  const ribbon = [rl, top, rr, top, rr, tail, ribbonX, tail - notch, rl, tail];
  // the ribbon's hard shadow on the paper, under the border so the ink red reads one colour all round,
  // and below the top edge so it never darkens the card's outline
  g.poly(ribbon.map((v, i) => (i % 2 ? Math.max(top + 4, v + CAST.y) : v + CAST.x))).fill({ color: TEMPLE.outline, alpha: CAST.alpha });
  // the ink red border: a bold rule, on a large card a thin one inside it, a key in each corner
  const ink = TEMPLE.inkRed;
  const key = small ? KEY_SMALL : KEY;
  g.roundRect(-w / 2 + INK_IN, -h / 2 + INK_IN, w - 2 * INK_IN, h - 2 * INK_IN, Math.max(4, radius - INK_IN / 2))
    .stroke({ color: ink, width: 5 });
  if (!small) g.rect(-w / 2 + RULE_IN, -h / 2 + RULE_IN, w - 2 * RULE_IN, h - 2 * RULE_IN).stroke({ color: ink, width: 2, alpha: 0.8 });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = sx * (w / 2 - RULE_IN);
      const y = sy * (h / 2 - RULE_IN);
      // a square hook turning inward: along the edge, in, back, and down again
      g.moveTo(x - sx * key, y).lineTo(x - sx * key, y - sy * key).lineTo(x - sx * key * 0.35, y - sy * key)
        .lineTo(x - sx * key * 0.35, y - sy * key * 0.45).lineTo(x - sx * key * 0.65, y - sy * key * 0.45);
      // without the rule, the hook's own corner closes it
      if (small) g.moveTo(x - sx * key, y).lineTo(x, y).lineTo(x, y - sy * key);
    }
  }
  g.stroke({ color: ink, width: small ? 3.5 : 4, cap: 'square', join: 'miter' });
  // the ribbon, over the border: from the top edge down to a notched tail above the bottom border
  g.poly(ribbon).fill(RIBBON[kind]);
  g.rect(rl + 10, top, 8, tail - top - 8).rect(rr - 18, top, 8, tail - top - 8).fill({ color: 0xffffff, alpha: 0.18 });
  g.poly(ribbon).stroke({ color: TEMPLE.outline, width: 5, join: 'round' });
  // the outline last, over the ribbon's top end
  g.roundRect(-w / 2, -h / 2, w, h, radius).stroke({ color: TEMPLE.outline, width: 8 });
  return g;
}

/** A paper card's drop shadow, w x h under the slip: it takes no taps, so the card's hit area stays the slip. */
export function cardShadow(w: number, h: number, radius: number): Graphics {
  const g = new Graphics().roundRect(-w / 2, -h / 2 + 12, w, h, radius).fill({ color: 0x000000, alpha: 0.45 });
  g.eventMode = 'none';
  return g;
}

/**
 * The icon's disc, `r` in radius: on a paper card aged paper (lit for an evolution, lighter in the
 * middle) inside a gold-leaf bezel and the ink outline, an evolution's with a second gold ring, so
 * any icon (red ones too) reads on it; on the corgi's the kind's colour (`corgi`), as it was.
 */
export function iconDisc(kind: CardKind, r: number, corgi: number): Graphics {
  if (!PAPER_CARDS) return new Graphics().circle(0, 0, r).fill(corgi).stroke({ color: COLORS.outline, width: 8 });
  const lit = kind === 'evolve';
  const g = new Graphics().circle(CAST.x, CAST.y, r + 4).fill({ color: TEMPLE.outline, alpha: CAST.alpha })
    .circle(0, 0, r).fill(TEMPLE.goldLeaf).stroke({ color: TEMPLE.outline, width: 8 })
    .circle(0, 0, r - 13).fill(discFill(lit)).stroke({ color: TEMPLE.bronze, width: 3 });
  return lit ? g.circle(0, 0, r - 20).stroke({ color: TEMPLE.goldLeaf, width: 4 }) : g;
}

/** The small badge of what an item evolves with, `r` in radius: lit paper in an ink ring on a paper card. */
export function pairBadge(r: number): Graphics {
  return PAPER_CARDS
    ? new Graphics().circle(CAST.x / 2, CAST.y / 2, r + 3).fill({ color: TEMPLE.outline, alpha: CAST.alpha })
      .circle(0, 0, r).fill(TEMPLE.paperLit).stroke({ color: TEMPLE.outline, width: 6 })
    : new Graphics().circle(0, 0, r).fill(COLORS.panelLocked).stroke({ color: COLORS.outline, width: 6 })
      .circle(0, 0, r - 4).stroke({ color: COLORS.gold, width: 3 });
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
