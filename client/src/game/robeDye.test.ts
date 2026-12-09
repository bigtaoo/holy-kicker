import { MONK_IDS } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../meta/balance';
import { dyeAtlas, dyeColours, dyedColour, hexRgb, luma, robeRects, robeRule, robeWeight, type Rgb, type RobeRule } from './robeDye';

/** An HSV colour (h in degrees) as 0..1 RGB. */
function hsv(h: number, s: number, v: number): Rgb {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)];
}

const rule = (monk: 'kicker' | 'fat' | 'novice') => robeRule(monk)!;

describe('the robe dye table', () => {
  it('draws every dye of the list and has a rule for every monk', () => {
    for (const d of BALANCE.dyes.list) expect(dyeColours(d.id), d.id).not.toBeNull();
    for (const m of MONK_IDS) {
      const r = rule(m);
      expect(r.base, m).toBeGreaterThan(r.shade);
      expect(r.parts.length, m).toBeGreaterThan(0);
    }
    expect(dyeColours('plaid')).toBeNull();
    expect(hexRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
  });
});

describe('which pixels are robe', () => {
  it('takes each monk his robe and leaves his skin, belt and knots', () => {
    const robe: [string, Rgb][] = [['kicker', hsv(30, 0.8, 0.9)], ['fat', hsv(354, 0.75, 0.7)], ['fat', hsv(2, 0.75, 0.5)], ['novice',
      hsv(45, 0.3, 0.9)]];
    for (const [m, c] of robe) expect(robeWeight(...c, rule(m as 'kicker')), m).toBe(1);
    const not: [string, Rgb][] = [
      ['kicker', hsv(15, 0.2, 0.9)], // skin
      ['kicker', hsv(25, 0.6, 0.25)], // the belt's leather
      ['fat', hsv(6, 0.5, 0.9)], // the belly's shading
      ['fat', hsv(30, 0.8, 0.8)], // his gold knot
      ['novice', hsv(355, 0.7, 0.6)], // his red sash
      ['novice', [0.5, 0.5, 0.5]], // grey
    ];
    for (const [m, c] of not) expect(robeWeight(...c, rule(m as 'kicker')), `${m} ${c.join()}`).toBe(0);
  });

  it('fades the outline in by value', () => {
    const r = rule('kicker');
    const w = robeWeight(...hsv(30, 0.8, r.val + 0.04), r);
    expect(w).toBeGreaterThan(0.4);
    expect(w).toBeLessThan(0.6);
  });
});

describe('the dyed colour', () => {
  const r: RobeRule = { parts: [], hue: [0, 60], sat: [0, 1], val: 0, base: 0.6, shade: 0.3 };
  const lit: Rgb = [0.8, 0.2, 0.1];
  const shadow: Rgb = [0.4, 0.1, 0.05];
  const near = (a: Rgb, b: Rgb) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

  it('maps the lit cloth to the lit colour and the cel shadow to the shadow, the folds between', () => {
    near(dyedColour(0.6, r, lit, shadow), lit);
    near(dyedColour(0.3, r, lit, shadow), shadow);
    near(dyedColour(0.45, r, lit, shadow), [0.6, 0.15, 0.075]);
  });

  it('darkens below the shadow toward black and lightens a highlight toward white', () => {
    near(dyedColour(0.15, r, lit, shadow), [0.2, 0.05, 0.025]);
    near(dyedColour(0, r, lit, shadow), [0, 0, 0]);
    const hi = dyedColour(0.9, r, lit, shadow);
    near(hi, [0.9, 0.6, 0.55]);
    near(dyedColour(9, r, lit, shadow), lit.map((v) => v + (1 - v) * 0.6) as Rgb);
  });
});

describe('dyeing an atlas', () => {
  it('recolours the robe pixels of the parts only, keeping alpha, skin and the rest of the atlas', () => {
    const r = rule('kicker');
    const width = 4;
    const px = new Uint8ClampedArray(width * 2 * 4);
    const put = (i: number, c: Rgb, a = 255) => px.set([...c.map((v) => Math.round(v * 255)), a], i * 4);
    const saffron = hsv(30, 0.8, 0.9);
    put(0, saffron);
    put(1, hsv(15, 0.2, 0.9)); // skin
    put(2, saffron, 0); // clear
    put(3, saffron, 128);
    put(4, saffron); // outside the rect
    const before = px.slice();
    const [l, s] = dyeColours('crimson')!;
    dyeAtlas(px, width, [{ x: 0, y: 0, w: 4, h: 1 }], r, l, s);
    const want = dyedColour(luma(...saffron.map((v) => Math.round(v * 255) / 255) as Rgb), r, l, s).map((v) => Math.round(v * 255));
    expect([...px.slice(0, 3)]).toEqual(want);
    expect([...px.slice(4, 12)]).toEqual([...before.slice(4, 12)]);
    expect([...px.slice(12, 16)]).toEqual([...want, 128]);
    expect([...px.slice(16)]).toEqual([...before.slice(16)]);
    expect(px[3]).toBe(255);
  });

  it("finds the parts' rects, skipping one the rig lacks", () => {
    const images = { torso: { x: 1, y: 2, w: 3, h: 4 }, head: { x: 0, y: 0, w: 1, h: 1 } };
    expect(robeRects(images, { ...rule('kicker'), parts: ['torso', 'cape'] })).toEqual([images.torso]);
  });
});
