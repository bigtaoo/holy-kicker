// Where the results screen's parts go in a landscape frame (ResultsScreen.ts): one panel in the
// middle with two columns, the run on the left (the header, what felled the hero, the next step,
// the chapter opened in its moon gate) and what it brought on the right (the rewards, the unlocks,
// the news), the buttons in one row along the panel's foot. The shorter column spreads its parts
// down the band (up to WIDE_SPREAD apart) rather than bunching them in its middle, so neither half
// of the panel stands empty. Pure, so it is tested without Pixi.

/** The space between a column's parts. */
export const WIDE_GAP = 30;
/** The most space between a shorter column's parts when they spread down the band. */
export const WIDE_SPREAD = 140;
/** The panel's padding round and between its columns. */
export const WIDE_PAD = 70;
/** The button row's band at the panel's foot, under its rule. */
export const WIDE_ROW_H = 190;

export interface WidePlan {
  /** The panel's size; its centre is the origin of every position here. */
  w: number;
  h: number;
  /** Each column's centre. */
  leftX: number;
  rightX: number;
  /** Each part's top, in each column's order. */
  left: number[];
  right: number[];
  /** The rule over the buttons and the buttons' centre. */
  ruleY: number;
  rowY: number;
  /** The columns' band, for the rule between them. */
  top: number;
  bottom: number;
}

/**
 * Tops for parts `heights` tall in a band `band` tall from `top`: at least WIDE_GAP apart, spread
 * up to WIDE_SPREAD apart when the band has room, the stack centred in what is left.
 */
function stack(heights: readonly number[], top: number, band: number): number[] {
  const sum = heights.reduce((n, h) => n + h, 0);
  const gaps = Math.max(0, heights.length - 1);
  const gap = gaps === 0 ? 0 : Math.min(WIDE_SPREAD, Math.max(WIDE_GAP, (band - sum) / gaps));
  let y = top + (band - sum - gap * gaps) / 2;
  return heights.map((h) => {
    const at = y;
    y += h + gap;
    return at;
  });
}

/** The panel for two columns `colW` wide holding parts `left` and `right` tall, the button row under them. */
export function widePlan(colW: number, left: readonly number[], right: readonly number[]): WidePlan {
  const tall = (hs: readonly number[]) => hs.reduce((n, h) => n + h, 0) + WIDE_GAP * Math.max(0, hs.length - 1);
  const band = Math.max(tall(left), tall(right));
  const w = 2 * colW + 3 * WIDE_PAD;
  const h = WIDE_PAD + band + WIDE_PAD / 2 + WIDE_ROW_H;
  const top = -h / 2 + WIDE_PAD;
  const ruleY = top + band + WIDE_PAD / 2;
  return {
    w,
    h,
    leftX: -(colW + WIDE_PAD) / 2,
    rightX: (colW + WIDE_PAD) / 2,
    left: stack(left, top, band),
    right: stack(right, top, band),
    ruleY,
    rowY: ruleY + WIDE_ROW_H / 2,
    top,
    bottom: top + band,
  };
}

/** Centres for buttons `widths` wide in one row `gap` apart, the row centred on 0. */
export function rowCentres(widths: readonly number[], gap: number): number[] {
  const total = widths.reduce((n, w) => n + w, 0) + gap * Math.max(0, widths.length - 1);
  let x = -total / 2;
  return widths.map((w) => {
    const at = x + w / 2;
    x += w + gap;
    return at;
  });
}

/** How far a panel `w` by `h` shrinks to fit a frame `fw` by `fh` with `margin` round it; never grows. */
export function fitScale(w: number, h: number, fw: number, fh: number, margin: number): number {
  return Math.min(1, (fw - 2 * margin) / w, (fh - 2 * margin) / h);
}

/** The band a landscape panel's columns may fill in a frame `fh` tall with `margin` round it, unshrunk. */
export function wideBand(fh: number, margin: number): number {
  return fh - 2 * margin - (WIDE_PAD * 1.5 + WIDE_ROW_H);
}

/**
 * The landscape panel with the run's monk: his stage (the `header` over his courtyard) heads the left
 * column, the `rest` go down the right column in order, but for the last `keep` of them, which stand
 * under the stage. The fewest stay on the left that let both columns fit the `band` the frame offers
 * (filled no taller than the parts need, nor than `header + room`), so the panel keeps its full size
 * where it can, and the lowest split otherwise; the stage takes the left column's remaining height,
 * at least `header + least`.
 */
export function poseSplit(
  header: number,
  rest: readonly number[],
  band: number,
  least: number,
  room: number,
): { keep: number; stageH: number } {
  const tall = (hs: readonly number[]) => hs.reduce((n, h) => n + h, 0) + WIDE_GAP * Math.max(0, hs.length - 1);
  const under = (keep: number) => (keep > 0 ? tall(rest.slice(rest.length - keep)) + WIDE_GAP : 0);
  const fill = Math.min(band, Math.max(header + room, tall(rest)));
  let keep = 0;
  let lowest = Infinity;
  for (let k = 0; k <= rest.length; k++) {
    const h = Math.max(tall(rest.slice(0, rest.length - k)), header + least + under(k));
    if (h < lowest) [keep, lowest] = [k, h];
    if (h <= fill) break;
  }
  return { keep, stageH: Math.max(fill, lowest) - under(keep) };
}
