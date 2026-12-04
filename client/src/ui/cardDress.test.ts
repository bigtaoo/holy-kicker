import { beforeAll, describe, expect, it } from 'vitest';
import { Graphics } from 'pixi.js';
import { FIBRE_ALPHA, PAPER_SHADES, iconDisc, pairBadge, paperFace, smallCard } from './cardDress';
import { TEMPLE } from './palette';
import { installHeadless } from '../testkit/headless';

beforeAll(installHeadless);

/** WCAG relative luminance of a 0xRRGGBB colour. */
function luminance(c: number): number {
  const ch = [16, 8, 0].map((s) => {
    const v = ((c >> s) & 0xff) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

describe('card dress', () => {
  it('draws a phone or a short landscape row card small, a tablet or a large desktop card full', () => {
    // a portrait card is 960 wide; a landscape row card about 794
    expect(smallCard(960, 390 / 1080)).toBe(true);
    expect(smallCard(960, 430 / 1080)).toBe(true);
    expect(smallCard(794, 1280 / 2560)).toBe(true);
    expect(smallCard(960, 768 / 1440)).toBe(false);
    expect(smallCard(794, 1920 / 2560)).toBe(false);
  });

  it('keeps the paper lighter at the top and the fibre within a few percent of it', () => {
    for (const shades of Object.values(PAPER_SHADES)) {
      expect(luminance(shades[0])).toBeGreaterThan(luminance(shades[2]));
      for (const paper of shades) {
        // the fibre: muted ink at FIBRE_ALPHA over the paper
        const mixed = luminance(paper) * (1 - FIBRE_ALPHA) + luminance(TEMPLE.inkMuted) * FIBRE_ALPHA;
        expect(1 - mixed / luminance(paper)).toBeLessThanOrEqual(0.04);
      }
    }
  });

  it('draws the face, disc and badge of each kind at both sizes', () => {
    for (const kind of ['relic', 'spell', 'passive', 'shrine', 'evolve'] as const) {
      for (const small of [false, true]) {
        const face = paperFace(kind, 960, 330, 28, -348, small);
        expect(face).toBeInstanceOf(Graphics);
        expect(face.width).toBeGreaterThanOrEqual(960);
      }
      // the disc and its hard shadow, cast 6 units right
      expect(iconDisc(kind, 92, 0).width).toBeCloseTo(198, 0);
    }
    expect(pairBadge(36).width).toBeCloseTo(81, 0);
  });
});
