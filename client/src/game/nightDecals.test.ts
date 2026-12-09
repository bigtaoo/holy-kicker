import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { galeBand, icePillar, leash, leeQuad, strikeCircle, tollRing } from './nightDecals';

// The night bosses' warning marks (nightDecals.ts): their extent at any point of the timer, and
// the ogre's gale band's safe spots, a pillar's lee clipped to the band.

function bounds(draw: (g: Graphics) => void): { width: number; height: number } {
  const g = new Graphics();
  draw(g);
  const b = g.getLocalBounds();
  return { width: b.width, height: b.height };
}

describe('night marks', () => {
  it('rings the toll and circles a strike out to their edge, whatever the timer says', () => {
    for (const k of [-1, 0, 0.5, 1, 2]) {
      const ring = bounds((g) => tollRing(g, 0, 0, 200, 1000, k));
      expect(ring.width).toBeGreaterThanOrEqual(2000);
      expect(ring.width).toBeLessThan(2030);
      const c = bounds((g) => strikeCircle(g, 0, 0, 300, k));
      expect(c.width).toBeGreaterThanOrEqual(600);
      expect(c.width).toBeLessThan(620);
    }
  });

  it('lays the gale band down the wind, as wide as it blows, with or without a lee', () => {
    for (const lees of [[], [{ x: 500, y: 0, r: 100 }], [{ x: 500, y: 900, r: 100 }]]) {
      for (const k of [0, 1]) {
        const b = bounds((g) => galeBand(g, 0, 0, 1, 0, 1600, 450, lees, k));
        expect(b.width).toBeGreaterThanOrEqual(1600);
        expect(b.width).toBeLessThan(1620);
        expect(b.height).toBeGreaterThanOrEqual(900);
        expect(b.height).toBeLessThan(920);
      }
    }
  });

  it('stands an ice pillar up from its foot, and strings the leash from the puppeteer to the hero', () => {
    const p = bounds((g) => icePillar(g, 0, 0, 60));
    expect(p.width).toBeGreaterThanOrEqual(120);
    expect(p.height).toBeGreaterThan(120);
    expect(bounds((g) => leash(g, 0, 0, 3000, 0, 700, 0.5)).width).toBeGreaterThanOrEqual(3000);
  });
});

describe('gale lee', () => {
  // a band from the origin along +x, 1600 long, 450 to each side
  const lee = (x: number, y: number, r: number) => leeQuad(0, 0, 1, 0, 1600, 450, { x, y, r });

  it("runs from the pillar down the wind to the band's end, r to each side", () => {
    expect(lee(500, 100, 100)).toEqual([500, 0, 1600, 0, 1600, 200, 500, 200]);
  });

  it("clips to the band's side and start", () => {
    expect(lee(500, 400, 100)).toEqual([500, 300, 1600, 300, 1600, 450, 500, 450]);
    expect(lee(-50, 0, 100)).toEqual([0, -100, 1600, -100, 1600, 100, 0, 100]);
  });

  it('has none for a pillar outside the band', () => {
    expect(lee(500, 600, 100)).toBeNull();
    expect(lee(1700, 0, 100)).toBeNull();
    expect(lee(-200, 0, 100)).toBeNull();
  });
});
