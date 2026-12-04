import { describe, expect, it } from 'vitest';
import { RIBBON, TEMPLE } from './palette';

/** WCAG relative luminance of a 0xRRGGBB colour. */
function luminance(c: number): number {
  const ch = [16, 8, 0].map((s) => {
    const v = ((c >> s) & 0xff) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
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
    expect(RIBBON.spell).toBe(TEMPLE.vermilion);
    expect(RIBBON.shrine).toBe(TEMPLE.bronze);
    expect(colours).not.toContain(0x5b8499);
  });
});
