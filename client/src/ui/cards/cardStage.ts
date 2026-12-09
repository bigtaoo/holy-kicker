// How tall the level-up cards stand and where their stack starts, on a frame `h` tall. Pure, so it
// is tested without Pixi (cardStage.test.ts); cardPanel.ts lays the heading and the hint above `top`.
//
// Down the middle (portrait, a tablet), as before: the cards just tall enough for their lines,
// within what the screen leaves, the stack centred under the heading but never above CARDS_TOP,
// which keeps the heading under the wave counter. In a row (a landscape run's frame, 1440 tall)
// the cards stand taller, as cards rather than strips, and the heading with the row is centred
// on the screen, the heading still clear of the build strip at the top. The corgi's flat cards keep
// the column's rule in a row too (`tall` false), as one card high.

/** The stack's top edge at the highest in a column; the heading and the hint sit above it. */
export const CARDS_TOP = 600;
/** The share of its width a card in a row stands at least, where the height allows. */
export const ROW_TALL = 0.55;
/** The heading and the hint above the row: the heading's top edge this far over the cards. */
const HEAD_BAND = 250;
/** The row's top edge at the highest: the heading's top then clears the build strip (y 150). */
const ROW_TOP = 500;
/** Room kept under the last card. */
const BOTTOM = 60;

export interface CardStage {
  /** One height for all the cards. */
  cardH: number;
  /** The first card's top edge. */
  top: number;
}

/**
 * The cards' height and top edge for `count` cards `cardW` wide, `gap` apart, whose lines want
 * `want` (never less than `minH`), on a frame `h` tall, in a row or a column; a row stands
 * tall and centred when `tall`.
 */
export function cardStage(h: number, row: boolean, count: number, cardW: number, want: number, minH: number, gap: number,
  tall = true): CardStage {
  if (row && tall) {
    const roomH = h - ROW_TOP - BOTTOM;
    const cardH = Math.max(minH, Math.min(Math.max(want, Math.round(ROW_TALL * cardW)), roomH));
    return { cardH, top: Math.max(ROW_TOP, Math.round((h - cardH + HEAD_BAND) / 2)) };
  }
  const n = row ? 1 : count;
  const roomH = Math.floor((h - CARDS_TOP - BOTTOM - (n - 1) * gap) / Math.max(1, n));
  const cardH = Math.max(minH, Math.min(want, roomH));
  const total = n * cardH + (n - 1) * gap;
  return { cardH, top: Math.max(CARDS_TOP, h / 2 - total / 2 + 60) };
}
