import { Text, type TextStyleOptions } from 'pixi.js';
import { getLocale } from '../../i18n';
import { COLORS } from './colors';
import { DISPLAY_SIZE, fontFor } from './fonts';

// Labels, and fitting a text into a box: it shrinks, then wraps, rather than overflowing.

/** A centred bold label; from DISPLAY_SIZE up it is display text (ui/widgets/fonts.ts). */
export function label(text: string, size = 48, fill = COLORS.text, extra: TextStyleOptions = {}, display = size >= DISPLAY_SIZE): Text {
  const t = new Text({
    text,
    style: { fontFamily: fontFor(getLocale(), display), fontSize: size, fill, fontWeight: 'bold', align: 'center', ...extra },
  });
  t.anchor.set(0.5);
  return t;
}

/** How far fit() shrinks a text before it wraps it instead: past this it gets hard to read. */
const MIN_SCALE = 0.75;

/**
 * Fits a text into `maxW`, keeping it centred: it shrinks to MIN_SCALE, then wraps onto two
 * lines (when they fit `maxH`), and only a text that still overflows shrinks further.
 */
export function fit(t: Text, maxW: number, maxH = Infinity): Text {
  t.scale.set(1);
  // a text its caller wraps itself only shrinks
  const own = t.style.wordWrap && !wrapped.has(t);
  if (!own) t.style.wordWrap = false;
  const width = t.width;
  if (width <= maxW) return t;
  if (own || width * MIN_SCALE <= maxW) return shrink(t, maxW / width);
  const tall = t.height;
  const cjk = /^(zh|ja|ko|th)/.test(getLocale());
  for (const s of [1, MIN_SCALE]) {
    t.style.wordWrap = true;
    t.style.breakWords = cjk;
    t.style.wordWrapWidth = maxW / s;
    if (t.width <= maxW / s + 1 && t.height < tall * 2.5 && t.height * s <= maxH) {
      wrapped.add(t);
      return shrink(t, s);
    }
  }
  t.style.wordWrap = false;
  return shrink(t, maxW / width);
}

/** The texts fit() wrapped, which it may unwrap again. */
const wrapped = new WeakSet<Text>();

function shrink(t: Text, s: number): Text {
  t.scale.set(s);
  return t;
}
