// Balanced wrapping for a card's effect lines: a wrapped text whose last line holds only a scrap
// ("3s", "Rice", or a character or two of Chinese) reads as a mistake. When that happens the
// wrap width narrows step by step, each step just under the widest line above the last, so a
// word (or, in a language without spaces, a character) moves down, until the last line is no
// longer a scrap; a width that would add a line is never taken. Pure: the caller measures.

/** A last line narrower than this share of the wrap width is a scrap. */
export const SCRAP = 1 / 3;
/** The width never narrows below this share of the original. */
const FLOOR = 0.6;
/** Narrowing steps at most. */
const TRIES = 10;

/**
 * The width to wrap a text at, at most `maxW`: `maxW` itself unless its last line would be a
 * scrap; then the widest narrower width that pulls enough down without adding a line, or failing
 * that the one whose last line came out longest. `wrap(w)` gives the widths of the lines the text
 * wraps into at width `w`.
 */
export function balancedWidth(maxW: number, wrap: (w: number) => readonly number[]): number {
  const first = wrap(maxW);
  const count = first.length;
  const last = (ws: readonly number[]) => ws[ws.length - 1] ?? 0;
  if (count < 2 || last(first) >= SCRAP * maxW) return maxW;
  let best = { w: maxW, tail: last(first) };
  let lines = first;
  let w = maxW;
  for (let i = 0; i < TRIES; i++) {
    // just under the widest line above the last pushes its last word down; never less than a small step
    const widest = Math.max(...lines.slice(0, -1));
    w = Math.floor(Math.min(widest - 1, w - maxW * 0.02));
    if (w < maxW * FLOOR) break;
    lines = wrap(w);
    if (lines.length !== count) break;
    const tail = last(lines);
    if (tail >= SCRAP * maxW) return w;
    if (tail > best.tail) best = { w, tail };
  }
  return best.w;
}
