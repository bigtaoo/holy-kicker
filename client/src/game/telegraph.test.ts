import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { setVision } from '../ui/layout/vision';
import { beatRing, disc, eyeBeam, lane, soulChain } from './telegraph';

function bounds(draw: (g: Graphics) => void): { x: number; y: number; width: number; height: number } {
  const g = new Graphics();
  draw(g);
  const b = g.getLocalBounds();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

describe('telegraphs', () => {
  it('lays a lane along its line, as wide as it reaches either side, with either icon', () => {
    for (const icon of ['hook', 'arrow'] as const) {
      for (const k of [0, 0.5, 1]) {
        const b = bounds((g) => lane(g, 0, 0, 1, 0, 500, 40, k, icon));
        expect(b.width).toBeGreaterThan(450);
        expect(b.width).toBeLessThan(560);
        expect(b.height).toBeGreaterThanOrEqual(80);
        expect(b.height).toBeLessThan(110);
      }
    }
  });

  it('draws a chain from end to end, with the hook head only when asked', () => {
    const bare = bounds((g) => soulChain(g, 0, 0, 0, 300, false));
    const hooked = bounds((g) => soulChain(g, 0, 0, 0, 300, true));
    expect(bare.height).toBeGreaterThanOrEqual(300);
    expect(hooked.height).toBeGreaterThan(bare.height);
    expect(bounds((g) => soulChain(g, 5, 5, 5, 5, true)).width).toBe(0);
  });

  it('runs a beam from the eye to the ground with the fan it sweeps into, either way it turns', () => {
    for (const turn of [1, -1]) {
      const b = bounds((g) => eyeBeam(g, 0, -70, 600, 0, 40, 0, 0, 0, turn, 1));
      expect(b.x + b.width).toBeGreaterThanOrEqual(600);
      // the fan lies on the side it turns to
      if (turn > 0) expect(b.y + b.height).toBeGreaterThan(200);
      else expect(b.y).toBeLessThan(-200);
    }
  });

  it('runs a beat ring out to its reach, flattened on the ground', () => {
    const early = bounds((g) => beatRing(g, 0, 0, 320, 0));
    const late = bounds((g) => beatRing(g, 0, 0, 320, 0.99));
    expect(early.width).toBeLessThan(late.width);
    expect(late.width).toBeGreaterThanOrEqual(640);
    expect(late.height).toBeLessThan(late.width * 0.6);
  });

  it('prints a disc exactly as round as its reach, stripes and all under a colour-blind palette', () => {
    for (const k of [0, 0.5, 1, 2]) {
      const b = bounds((g) => disc(g, 100, 50, 200, k));
      expect(b.width).toBeGreaterThanOrEqual(400);
      expect(b.width).toBeLessThan(412);
      expect(b.height).toBeCloseTo(b.width);
    }
    setVision('redGreen');
    try {
      const g = new Graphics();
      disc(g, 0, 0, 200, 0.5);
      expect(g.getLocalBounds().width).toBeLessThan(412);
    } finally {
      setVision('normal');
    }
  });
});
