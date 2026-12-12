import { Graphics } from 'pixi.js';
import type { CardKind } from '@hk/engine';
import { PAPER_CARDS, iconDisc } from './cardDress';
import { RIBBON } from '../widgets/palette';
import { COLORS } from '../widgets/colors';

// Each card kind's colour and the shape a card draws on its disc when the icon sheet has no icon for it.
// A wayside site's cards (docs/run-variety.md) and a stele's curses stay warm, like the shrine's: they are
// the temple's offers, never something of the enemy's.

/** A shrine's disc on the corgi's cards: temple lacquer, deeper than the danger red. */
const SHRINE_RED = 0xb04a42;

/** Each kind's colour: the monk's ribbons (palette.ts), the corgi's discs as they were. */
export const KIND_COLOR: Record<CardKind, number> = PAPER_CARDS ? RIBBON : {
  relic: COLORS.saffron,
  spell: COLORS.slate,
  passive: COLORS.jade,
  shrine: SHRINE_RED,
  wayside: 0xd8607a,
  curse: 0x2a3060,
  evolve: COLORS.gold,
};

const LIGHT = 0xfff2d8;

/** The disc and drawn shape of a `kind` card, `r` in radius. */
export function shape(kind: CardKind, r: number): Graphics {
  const g = iconDisc(kind, r, KIND_COLOR[kind]);
  const ink = { color: COLORS.outline, width: 6 };
  if (kind === 'relic') {
    // the cuju: a ball with two seams
    g.circle(0, 0, r * 0.55).fill(LIGHT).stroke(ink);
    g.moveTo(-r * 0.55, 0).lineTo(r * 0.55, 0).moveTo(0, -r * 0.55).lineTo(0, r * 0.55).stroke({ color: COLORS.outline, width: 5 });
  } else if (kind === 'spell') {
    g.star(0, 0, 5, r * 0.62, r * 0.28).fill(0xffffff).stroke(ink);
  } else if (kind === 'evolve') {
    // a rising arrow over a burst
    const k = r * 0.62;
    g.star(0, 0, 8, k, k * 0.62).fill(LIGHT).stroke(ink);
    g.poly([0, -k * 0.7, k * 0.42, -k * 0.1, k * 0.16, -k * 0.1, k * 0.16, k * 0.55, -k * 0.16, k * 0.55, -k * 0.16, -k * 0.1, -k * 0.42,
      -k * 0.1]).fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 5 });
  } else if (kind === 'shrine') {
    // an incense flame
    const k = r * 0.6;
    g.poly([0, -k, k * 0.55, k * 0.15, 0, k * 0.7, -k * 0.55, k * 0.15]).fill(LIGHT).stroke(ink);
  } else if (kind === 'wayside') {
    // a paper lantern: a round body under a cap, its ribs drawn across
    const k = r * 0.5;
    g.rect(-k * 0.45, -k * 1.1, k * 0.9, k * 0.3).fill(COLORS.outline);
    g.ellipse(0, 0, k * 0.85, k * 0.95).fill(0xffc860).stroke(ink);
    g.moveTo(-k * 0.8, -k * 0.3).lineTo(k * 0.8, -k * 0.3).moveTo(-k * 0.8, k * 0.3).lineTo(k * 0.8, k * 0.3)
      .stroke({ color: COLORS.outline, width: 4 });
  } else if (kind === 'curse') {
    // a talisman slip with a red seal
    const k = r * 0.55;
    g.rect(-k * 0.55, -k, k * 1.1, k * 2).fill(LIGHT).stroke(ink);
    g.circle(0, k * 0.15, k * 0.38).fill(0xc8401c).stroke({ color: COLORS.outline, width: 4 });
  } else {
    const k = r * 0.55;
    g.poly([0, -k, k, 0, 0, k, -k, 0]).fill(0xffffff).stroke(ink);
  }
  return g;
}
