import { THEME } from '../../theme';

// Small UI building blocks in logical units (the 1080-wide design), in the sticker style of the
// figures: flat colours, a thick dark outline and one hard shadow (colors.ts, text.ts, panel.ts,
// button.ts, badges.ts, meter.ts). This one holds the colours they share.

/**
 * The shell's surfaces: a temple's dark green-grey lacquer with gold trim for the monk, a
 * spacecraft's cool steel with pale steel-blue trim for the corgi (his white suit and chapter card).
 */
const SURFACES = THEME === 'corgi'
  ? { bg: 0x1b2026, panel: 0x2b333b, panelLocked: 0x22282e, outline: 0x0a0d10, dim: 0x9ba6b0, trim: 0x9db8c9 }
  : { bg: 0x1d2420, panel: 0x2c3631, panelLocked: 0x232a26, outline: 0x0b0e0c, dim: 0x9ca7a1, trim: 0xc9a35a };

export const COLORS = {
  bg: SURFACES.bg,
  panel: SURFACES.panel,
  panelLocked: SURFACES.panelLocked,
  outline: SURFACES.outline,
  text: 0xffffff,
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
