import { describe, expect, it } from 'vitest';
import { RIBBON, TEMPLE, mixColor } from './palette';
import { COLORS } from './widgets';

/** WCAG relative luminance of a 0xRRGGBB colour. */
function luminance(c: number): number {
  const ch = [16, 8, 0].map((s) => {
    const v = ((c >> s) & 0xff) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** CIE76 colour difference of two 0xRRGGBB colours (about 2.3 is just noticeable). */
function deltaE(a: number, b: number): number {
  const lab = (c: number) => {
    const [r, g, b2] = [16, 8, 0].map((s) => {
      const v = ((c >> s) & 0xff) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b2) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b2);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b2) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

function contrast(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('temple palette', () => {
  it('keeps every text pairing the bible names readable (WCAG 4.5)', () => {
    // docs/art-direction.md section 4: ink on paper, cream on lacquer and night
    const pairs: [string, number, number][] = [
      ['ink on paper', TEMPLE.ink, TEMPLE.paper],
      ['ink on lit paper', TEMPLE.ink, TEMPLE.paperLit],
      ['muted ink on paper', TEMPLE.inkMuted, TEMPLE.paper],
      ["ink on aged paper (a card's foot)", TEMPLE.ink, TEMPLE.paperAged],
      ['muted ink on aged paper', TEMPLE.inkMuted, TEMPLE.paperAged],
      ['a new item\'s vermilion tag on paper', TEMPLE.vermilion, TEMPLE.paper],
      ['cream on lacquer', TEMPLE.cream, TEMPLE.lacquer],
      ['cream on the night', TEMPLE.cream, TEMPLE.nightDeep],
      ['gold leaf on deep lacquer', TEMPLE.goldLeaf, TEMPLE.lacquerDeep],
    ];
    for (const [name, fg, bg] of pairs) expect(contrast(fg, bg), name).toBeGreaterThanOrEqual(4.5);
  });

  it('gives every card kind its own warm ribbon, none of them slate', () => {
    const colours = Object.values(RIBBON);
    expect(new Set(colours).size).toBe(colours.length);
    expect(RIBBON.spell).toBe(TEMPLE.cinnabar);
    expect(RIBBON.shrine).toBe(TEMPLE.bronze);
    expect(colours).not.toContain(0x5b8499);
  });

  it("keeps the ribbons apart from each other, from the border's ink red and the danger red", () => {
    const kinds = Object.entries(RIBBON);
    for (const [i, [a, ca]] of kinds.entries()) {
      for (const [b, cb] of kinds.slice(i + 1)) expect(deltaE(ca, cb), `${a} and ${b}`).toBeGreaterThanOrEqual(25);
      // a ribbon hangs over the red ink border: it must never read as part of it
      expect(deltaE(ca, TEMPLE.inkRed), `${a} on the border`).toBeGreaterThanOrEqual(30);
    }
    expect(deltaE(RIBBON.spell, COLORS.danger)).toBeGreaterThanOrEqual(25);
    // the border is the quiet red, the new tag the loud one
    expect(deltaE(TEMPLE.inkRed, TEMPLE.vermilion)).toBeGreaterThanOrEqual(15);
  });

  it('mixes colours channel by channel', () => {
    expect(mixColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixColor(0x102030, 0x405060, 0)).toBe(0x102030);
    expect(mixColor(0x102030, 0x405060, 1)).toBe(0x405060);
    // out of range clamps to the ends, never spilling into a neighbouring channel
    expect(mixColor(0x000000, 0xffffff, 1.2)).toBe(0xffffff);
    expect(mixColor(0x102030, 0x405060, -0.5)).toBe(0x102030);
  });
});
