import { beforeAll, describe, expect, it } from 'vitest';
import { Graphics } from 'pixi.js';
import { FIBRE_ALPHA, PAPER_CARDS, PAPER_SHADES, cardShadow, iconDisc, pairBadge, paperFace, smallCard } from './cardDress';
import { TEMPLE } from '../widgets/palette';
import { installHeadless } from '../../testkit/headless';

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
      // on paper the disc and its hard shadow, cast 6 units right; the corgi's disc has none
      expect(iconDisc(kind, 92, 0).width).toBeCloseTo(PAPER_CARDS ? 198 : 192, 0);
    }
    expect(pairBadge(36).width).toBeCloseTo(PAPER_CARDS ? 81 : 78, 0);
  });

  it('keeps the drop shadow out of the slip, so a tap just below a card never picks it', () => {
    const face = paperFace('spell', 960, 330, 28, -348);
    // only the outline's outer half reaches past the slip
    expect(face.getLocalBounds().maxY).toBeLessThanOrEqual(330 / 2 + 4);
    expect(face.containsPoint({ x: 0, y: 330 / 2 + 6 })).toBe(false);
    const shadow = cardShadow(960, 330, 28);
    expect(shadow.eventMode).toBe('none');
    expect(shadow.getLocalBounds().maxY).toBeCloseTo(330 / 2 + 12, 0);
  });

  it('makes a shared gradient again after a card is destroyed with its textures', () => {
    if (!PAPER_CARDS) return;
    // Pixi's destroy(true) destroys the last fill a Graphics drew with: on a disc, the shared paper gradient
    const gradientOf = (g: Graphics) => {
      for (const ins of g.context.instructions) {
        if (ins.action === 'fill' && ins.data.style.fill && 'colorStops' in ins.data.style.fill) return ins.data.style.fill;
      }
      return null;
    };
    const old = iconDisc('relic', 92, 0);
    const shared = gradientOf(old);
    expect(shared).not.toBeNull();
    expect(gradientOf(iconDisc('passive', 92, 0))).toBe(shared);
    // as a render leaves it: the gradient drawn into its texture
    shared?.buildGradient();
    old.destroy(true);
    expect(shared?.colorStops).toHaveLength(0);
    const fresh = gradientOf(iconDisc('relic', 92, 0));
    expect(fresh).not.toBe(shared);
    expect(fresh?.colorStops.length).toBeGreaterThan(0);
  });
});
