import type { CardKind } from '@hk/engine';

// The monk's temple palette (docs/art-direction.md section 4): the warm temple the UI is made of
// (red lacquer frames, talisman paper, gold leaf) against the cold night of the world. Only the
// monk wears it; the corgi keeps its own SURFACES (widgets/colors.ts). Rules of use: ink on paper, cream
// on lacquer and night, gold for the one bright highlight, danger red never as decoration.

export const TEMPLE = {
  /** The modal shade, backdrops and the sky behind the cards. */
  night: 0x1b2140,
  nightDeep: 0x141a33,
  /** Frames, bars and panel fields. */
  lacquer: 0x6b1c14,
  lacquerDeep: 0x4a120d,
  lacquerLit: 0x8a2a1c,
  /** What is locked or set into a panel: lacquer not yet lit, darker than the field, never grey. */
  lacquerUnlit: 0x34110c,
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
  /** The red ink of a new item's tag and a talisman's seal; deeper than the danger red. */
  vermilion: 0xb0281c,
  /** The quiet ink red of a paper card's border and rule, so the ribbon is the card's one bright red. */
  inkRed: 0x7a2418,
  /** A spell's ribbon: a bright orange-leaning red, apart from both the border's ink and the danger red. */
  cinnabar: 0xe8642a,
  /** Bells, locks and the shrine's blessings. */
  bronze: 0x9a6a2e,
  /** The sticker outline round UI pieces. */
  outline: 0x1a0e0a,
} as const;

/**
 * The ribbon a paper card wears for its kind: a card's kind is told by this, never by the card's
 * own colour. Relic saffron, spell cinnabar, passive jade, shrine bronze, a wayside site's rose (warm: the temple's
 * offer), a curse's night indigo (the night's own colour: it feeds the enemy), evolution gold.
 */
export const RIBBON: Record<CardKind, number> = {
  relic: 0xf0a020,
  spell: TEMPLE.cinnabar,
  passive: 0x4fd1a0,
  shrine: TEMPLE.bronze,
  wayside: 0xd8607a,
  curse: 0x2a3060,
  evolve: 0xffd860,
};

/** a..b by k in 0..1 (clamped), channel by channel. */
export function mixColor(a: number, b: number, mix: number): number {
  const k = Math.min(1, Math.max(0, mix));
  const ch = (s: number) => Math.round(((a >> s) & 0xff) + (((b >> s) & 0xff) - ((a >> s) & 0xff)) * k) << s;
  return ch(16) | ch(8) | ch(0);
}
