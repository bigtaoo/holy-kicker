// Balanced wrapping for a card's effect lines: a wrapped text whose last line holds only a scrap
// ("3s", "Rice", or a character or two of Chinese) reads as a mistake. When that happens the
// wrap width narrows step by step, each step just under the widest line above the last, so a
// word (or, in a language without spaces, a character) moves down, until the last line is no
// longer a scrap; a width that would add a line, or split a word (Pixi's breakWords does that to
// a word wider than the width), is never taken. Pure: the caller measures.

/** A last line narrower than this share of the wrap width is a scrap. */
export const SCRAP = 1 / 3;
/** The width never narrows below this share of the original. */
const FLOOR = 0.6;
/** Narrowing steps at most. */
const TRIES = 10;

/** A letter or digit: a line may not break between two of them. */
const WORD_CHAR = /[\p{L}\p{N}]/u;
/** Scripts written without spaces between words, wrapped character by character. */
const ANY_BREAK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const inWord = (c: string | undefined) => !!c && WORD_CHAR.test(c) && !ANY_BREAK.test(c);

/**
 * Whether wrapping `text` into `lines` broke a line inside a word: between two letters or digits
 * of a spaced script with nothing between them in `text`. Lines the text does not hold in order
 * (a renderer that rewrote them) count as no split.
 */
export function splitsWord(text: string, lines: readonly string[]): boolean {
  let pos = 0;
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    while (pos < text.length && /\s/.test(text[pos])) pos++;
    if (!line) continue;
    if (!text.startsWith(line, pos)) return false;
    pos += line.length;
    if (i < lines.length - 1 && inWord(text[pos - 1]) && inWord(text[pos])) return true;
  }
  return false;
}

/**
 * The width to wrap a text at, at most `maxW`: `maxW` itself unless its last line would be a
 * scrap; then the widest narrower width that pulls enough down without adding a line, or failing
 * that the one whose last line came out longest. `wrap(w)` gives the widths of the lines the text
 * wraps into at width `w`, or null when that width splits a word (no narrower one is then tried).
 */
export function balancedWidth(maxW: number, wrap: (w: number) => readonly number[] | null): number {
  const first = wrap(maxW);
  if (!first) return maxW;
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
    const next = wrap(w);
    if (!next || next.length !== count) break;
    lines = next;
    const tail = last(lines);
    if (tail >= SCRAP * maxW) return w;
    if (tail > best.tail) best = { w, tail };
  }
  return best.w;
}
