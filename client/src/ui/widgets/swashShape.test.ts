import { describe, expect, it } from 'vitest';
import { SWASH_WIPE, swashShape, swashWipe } from './swashShape';

const xs = (poly: number[]) => poly.filter((_, i) => i % 2 === 0);
const ys = (poly: number[]) => poly.filter((_, i) => i % 2 === 1);

describe('brush swash shape', () => {
  it('wipes in over its time with an ease-out, and shows all of it from then on', () => {
    expect(swashWipe(0)).toBe(0);
    expect(swashWipe(-1)).toBe(0);
    expect(swashWipe(SWASH_WIPE / 2)).toBeGreaterThan(0.5);
    expect(swashWipe(SWASH_WIPE)).toBe(1);
    expect(swashWipe(Infinity)).toBe(1);
  });

  it('draws nothing before the brush touches down', () => {
    expect(swashShape(600, 120, 0)).toEqual({ body: [], strands: [] });
  });

  it('stays inside its length and a little more than its thickness, centred on the origin', () => {
    const { body, strands } = swashShape(600, 120, 1);
    for (const p of [body, ...strands]) {
      expect(p.length % 2).toBe(0);
      expect(Math.min(...xs(p))).toBeGreaterThanOrEqual(-300 - 30);
      expect(Math.max(...xs(p))).toBeLessThanOrEqual(300 + 1e-9);
      expect(Math.min(...ys(p))).toBeGreaterThan(-90);
      expect(Math.max(...ys(p))).toBeLessThan(90);
    }
    expect(strands).toHaveLength(6);
  });

  it('grows from the left as it wipes in, the bristle streaks only once the brush reaches them', () => {
    const reach = (r: number) => {
      const { body, strands } = swashShape(600, 120, r);
      return Math.max(...xs(body), ...strands.flatMap(xs));
    };
    expect(swashShape(600, 120, 0.3).strands).toHaveLength(0);
    expect(reach(0.3)).toBeLessThan(reach(0.6));
    expect(reach(0.6)).toBeLessThan(reach(1));
    expect(reach(0.3)).toBeCloseTo(-300 + 0.3 * 600, 0);
    expect(swashShape(600, 120, 0.7).strands.length).toBeGreaterThan(0);
    expect(swashShape(600, 120, 0.7).strands.length).toBeLessThanOrEqual(6);
  });

  it('frays: its body ends before the tail streaks do', () => {
    const { body, strands } = swashShape(600, 120, 1);
    const bodyEnd = Math.max(...xs(body));
    expect(Math.max(...strands.flatMap(xs))).toBeGreaterThan(bodyEnd + 40);
  });
});
