import type { CardKind } from '@hk/engine';

// The monk's temple palette (docs/art-direction.md section 4): the warm temple the UI is made of
// (red lacquer frames, talisman paper, gold leaf) against the cold night of the world. Only the
// monk wears it; the corgi keeps its own SURFACES (widgets.ts). Rules of use: ink on paper, cream
// on lacquer and night, gold for the one bright highlight, danger red never as decoration.

export const TEMPLE = {
  /** The modal shade, backdrops and the sky behind the cards. */
  night: 0x1b2140,
  nightDeep: 0x141a33,
  /** Frames, bars and panel fields. */
  lacquer: 0x6b1c14,
  lacquerDeep: 0x4a120d,
  lacquerLit: 0x8a2a1c,
  /** Trim lines and headings on lacquer. */
  goldLeaf: 0xe8b84a,
  /** Content slips: cards, rows, tooltips. */
  paper: 0xf2d98a,
  paperAged: 0xe6c676,
  paperLit: 0xfff3d0,
  /** Text and marks on paper. */
  ink: 0x2e1c12,
  inkMuted: 0x6b4426,
  /** Text on lacquer and night. */
  cream: 0xfff4de,
  creamMuted: 0xc9a27a,
  /** The red ink of a talisman's border and its seal; deeper than the danger red. */
  vermilion: 0xb0281c,
  /** Bells, locks and the shrine's blessings. */
  bronze: 0x9a6a2e,
  /** The sticker outline round UI pieces. */
  outline: 0x1a0e0a,
} as const;

/**
 * The ribbon a paper card wears for its kind: a card's kind is told by this, never by the card's
 * own colour. Relic saffron, spell vermilion, passive jade, shrine bronze, evolution gold.
 */
export const RIBBON: Record<CardKind, number> = {
  relic: 0xf0a020,
  spell: TEMPLE.vermilion,
  passive: 0x4fd1a0,
  shrine: TEMPLE.bronze,
  evolve: 0xffd860,
};
