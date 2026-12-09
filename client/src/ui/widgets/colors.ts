import { THEME } from '../../theme';
import { TEMPLE } from './palette';

// Small UI building blocks in logical units (the 1080-wide design), in the sticker style of the
// figures: flat colours, a thick dark outline and one hard shadow (colors.ts, text.ts, panel.ts,
// button.ts, badges.ts, meter.ts). This one holds the colours they share.

/**
 * The shell's surfaces. The monk's are the theme bible's (docs/art-direction.md section 4, TEMPLE in
 * palette.ts): the night behind everything, red lacquer for bars, panels and secondary buttons, an
 * unlit lacquer for what is locked or set in, cream text with its muted cream, gold-leaf trim. The
 * corgi keeps a spacecraft's cool steel with pale steel-blue trim (his white suit and chapter card).
 */
const SURFACES = THEME === 'corgi'
  ? { bg: 0x1b2026, panel: 0x2b333b, panelLocked: 0x22282e, outline: 0x0a0d10, text: 0xffffff, dim: 0x9ba6b0, trim: 0x9db8c9 }
  : {
    bg: TEMPLE.night,
    panel: TEMPLE.lacquer,
    panelLocked: TEMPLE.lacquerUnlit,
    outline: TEMPLE.outline,
    text: TEMPLE.cream,
    dim: TEMPLE.creamMuted,
    trim: TEMPLE.goldLeaf,
  };

export const COLORS = {
  bg: SURFACES.bg,
  panel: SURFACES.panel,
  panelLocked: SURFACES.panelLocked,
  outline: SURFACES.outline,
  text: SURFACES.text,
  dim: SURFACES.dim,
  saffron: 0xf0a020,
  copper: 0xd88a4a,
  jade: 0x4fd1a0,
  danger: 0xe0303a,
  /** The panels' corner brackets and the bars' trim. */
  trim: SURFACES.trim,
  /** The one bright highlight gold: selected, evolved, found, the key caps. */
  gold: 0xffd860,
  /** Spells' discs and rims: a deep slate, the cool note next to saffron and jade. */
  slate: 0x5b8499,
};

/** `color` moved towards black (k < 0) or white (k > 0) by |k|. */
export function shade(color: number, k: number): number {
  const to = k < 0 ? 0 : 255;
  const a = Math.abs(k);
  const ch = (shift: number) => {
    const c = (color >> shift) & 0xff;
    return Math.round(c + (to - c) * a) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}

/** WCAG relative luminance of a 0xRRGGBB colour. */
export function luminance(c: number): number {
  const ch = [16, 8, 0].map((s) => {
    const v = ((c >> s) & 0xff) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG contrast ratio of two colours (1 to 21). */
export function contrast(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * `text` on `fill`, or when that falls under WCAG AA (4.5) whichever of the outline ink and white
 * reads better: cream on a saffron, jade or copper button turns to ink.
 */
export function readableOn(fill: number, text: number): number {
  if (contrast(text, fill) >= 4.5) return text;
  return contrast(COLORS.outline, fill) >= contrast(0xffffff, fill) ? COLORS.outline : 0xffffff;
}
