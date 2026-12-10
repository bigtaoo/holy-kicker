import { Color, Container, FillGradient, Graphics } from 'pixi.js';
import { FIBRE_ALPHA, PAPER_CARDS, PAPER_SHADES, fibreRandom } from '../cards/cardDress';
import { COLORS } from './colors';
import { TEMPLE, mixColor } from './palette';
import { panel } from './panel';

// The talisman slip a panel's content sits on (docs/art-direction.md "Materials": lacquer frame,
// paper slips, night): a task's row, a milestone's or a lamp's tile, a day of the welcome week, a
// shop offer. Lighter paper than a level-up card's dress (cardDress.ts): the shading top to foot, a
// faint fibre, one ink red rule and the outline, its text in ink. A slip that waits to be claimed is
// lit paper in a gold-leaf rule; one not yet reached is aged paper, a step darker. The corgi keeps the
// dark panels it had (docs/reskin.md "Frozen"): each caller names the fill it used, or none.

export type SlipTone = 'plain' | 'lit' | 'unlit';

/**
 * Text on a slip: ink and muted ink on the monk's paper, cream and muted cream on the corgi's panels. An
 * amount of jade or copper is ink on paper too (their greens and oranges do not read on it; the coin's
 * icon beside it says which), its coin's colour on the corgi's panel.
 */
export const SLIP_INK = PAPER_CARDS
  ? { text: TEMPLE.ink, dim: TEMPLE.inkMuted, jade: TEMPLE.ink, copper: TEMPLE.ink }
  : { text: COLORS.text, dim: COLORS.dim, jade: COLORS.jade, copper: COLORS.copper };

/** The shades of each tone, top to foot; unlit is aged paper towards muted ink, still light enough for muted ink to read. */
export const SLIP_SHADES: Record<SlipTone, readonly number[]> = {
  plain: PAPER_SHADES.plain,
  lit: PAPER_SHADES.lit,
  unlit: [TEMPLE.paperAged, mixColor(TEMPLE.paperAged, TEMPLE.inkMuted, 0.04), mixColor(TEMPLE.paperAged, TEMPLE.inkMuted, 0.08)],
};

/** The rule's inset from the slip's edge, and its ink: quiet ink red, gold leaf on a lit slip. */
const RULE_IN = 10;
const RULE = { plain: TEMPLE.inkRed, lit: TEMPLE.goldLeaf, unlit: TEMPLE.inkRed } as const;
/** The slip's hard shadow on the lacquer under it. */
const DROP = { y: 8, alpha: 0.4 } as const;

const fills = new Map<SlipTone, FillGradient>();
/** A tone's gradient, made once (it is a texture) and again once a destroyed slip has emptied it. */
function slipFill(tone: SlipTone): FillGradient {
  let g = fills.get(tone);
  if (!g || g.colorStops.length === 0) {
    const shades = SLIP_SHADES[tone];
    fills.set(
      tone,
      g = new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        colorStops: shades.map((c, i) => ({ offset: i / (shades.length - 1), color: new Color(c).toHex() })),
        textureSpace: 'local',
      }),
    );
  }
  return g;
}

/**
 * A slip w x h centred on its origin, of `tone`, `radius` round. On the corgi it is `corgi`'s panel
 * (that fill, the same radius), or nothing where the content sat straight on the panel.
 */
export function paperSlip(w: number, h: number, tone: SlipTone = 'plain', radius = 18, corgi?: number): Container {
  const c = new Container();
  if (!PAPER_CARDS) {
    if (corgi !== undefined) c.addChild(panel(w, h, corgi, radius));
    return c;
  }
  const drop = new Graphics().roundRect(-w / 2, -h / 2 + DROP.y, w, h, radius).fill({ color: 0x000000, alpha: DROP.alpha });
  drop.eventMode = 'none';
  const g = new Graphics().roundRect(-w / 2, -h / 2, w, h, radius).fill(slipFill(tone));
  // the fibre, a few streaks a few percent darker than the paper
  const rnd = fibreRandom(w * 7919 + h * 104729 + tone.length);
  for (let i = 0; i < Math.max(2, Math.round(h / 30)); i++) {
    const y = -h / 2 + 14 + rnd() * (h - 28);
    const x = -w / 2 + 16 + rnd() * w * 0.5;
    g.moveTo(x, y).bezierCurveTo(x + w * 0.15, y - 3, x + w * 0.3, y + 3, x + w * (0.2 + rnd() * 0.25), y + (rnd() - 0.5) * 6);
  }
  g.stroke({ color: TEMPLE.inkMuted, width: 3, alpha: FIBRE_ALPHA });
  const inner = Math.max(4, radius - RULE_IN / 2);
  g.roundRect(-w / 2 + RULE_IN, -h / 2 + RULE_IN, w - 2 * RULE_IN, h - 2 * RULE_IN, inner)
    .stroke({ color: RULE[tone], width: tone === 'lit' ? 6 : 4 });
  g.roundRect(-w / 2, -h / 2, w, h, radius).stroke({ color: TEMPLE.outline, width: 6 });
  c.addChild(drop, g);
  return c;
}
