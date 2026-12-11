import { describe, expect, it } from 'vitest';
import { dangerColor } from '../ui/layout/vision';
import { eyeTarget, lazyRecolor, recolorPixel } from './eyeSheet';
import type { MobSheet } from './mobView';
import { double } from '../testkit/double';

// The red eyes under a red–green palette (docs/design.md "Accessibility"): the shader's sum in
// plain code. Strongly red pixels turn to the palette's danger colour; the cold bodies, the
// greys and the warm saffron of the monk barely move.

const MAGENTA = dangerColor('redGreen');
const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const moved = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

describe('eye recolour', () => {
  it('only the red–green palette recolours, to its danger colour', () => {
    expect(eyeTarget('redGreen')).toBe(MAGENTA);
    expect(eyeTarget('normal')).toBeNull();
    expect(eyeTarget('blueYellow')).toBeNull();
  });

  it('turns a red eye to the danger colour, keeping its brightness', () => {
    const out = recolorPixel(rgb(0xff2a2a), MAGENTA);
    expect(moved(out, rgb(MAGENTA))).toBeLessThan(0.02);
    // a darker red eye turns to a darker magenta
    const dark = recolorPixel(rgb(0xb01010), MAGENTA);
    expect(dark[2]).toBeGreaterThan(dark[1] + 0.3);
    expect(dark[0]).toBeLessThan(0.75);
  });

  it('leaves teal, purple, grey, the outline and the saffron alone', () => {
    for (const c of [0x2fa39a, 0x6a4c9c, 0x8a9099, 0x2a1f1a, 0xf2a83b, 0xffd166]) {
      expect(moved(recolorPixel(rgb(c), MAGENTA), rgb(c))).toBeLessThan(0.01);
    }
  });

  it("bakes a look's copy only when the sheet is first read, and once", () => {
    const sheet = double<MobSheet>({ meta: {}, textures: [] });
    const copy = double<MobSheet>({ meta: {}, textures: [] });
    let baked = 0;
    const look = lazyRecolor({ sheet, alt: undefined as MobSheet | undefined }, 'sheet', () => (baked++, copy));
    lazyRecolor(look, 'alt', () => copy);
    expect(baked).toBe(0);
    expect(look.sheet).toBe(copy);
    expect(look.sheet).toBe(copy);
    expect(baked).toBe(1);
    expect(look.alt).toBeUndefined();
  });
});
