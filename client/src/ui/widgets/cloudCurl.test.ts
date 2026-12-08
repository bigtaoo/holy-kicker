import { describe, expect, it } from 'vitest';
import { cloudCurl } from './cloudCurl';

describe('cloudCurl', () => {
  const paths = cloudCurl(40);

  it('is a spiral and two arms', () => {
    expect(paths).toHaveLength(3);
    for (const p of paths) {
      expect(p.length % 2).toBe(0);
      expect(p.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('stays inside the corner square it reaches, never past the frame edges', () => {
    for (const p of paths) {
      for (const v of p) {
        expect(v).toBeGreaterThanOrEqual(-0.001);
        expect(v).toBeLessThanOrEqual(40.001);
      }
    }
  });

  it('runs its arms along the two edges from the spiral', () => {
    const [spiral, top, left] = paths;
    // the top arm starts where the spiral does, on the top edge
    expect(top![0]).toBeCloseTo(spiral![0]!);
    expect(top![1]).toBeCloseTo(0);
    expect(spiral![1]).toBeCloseTo(0);
    // and reaches along it; the left arm is its mirror down the left edge
    expect(top![2]).toBeGreaterThan(30);
    expect(left![0]).toBeCloseTo(0);
    expect(left![3]).toBeGreaterThan(30);
  });

  it('winds the spiral inwards', () => {
    const [spiral] = paths;
    const c = 40 * 0.36;
    const dist = (i: number) => Math.hypot(spiral![i]! - c, spiral![i + 1]! - c);
    expect(dist(spiral!.length - 2)).toBeLessThan(dist(0) * 0.5);
  });

  it('scales with its reach', () => {
    const big = cloudCurl(80);
    expect(big[1]![2]).toBeCloseTo(cloudCurl(40)[1]![2]! * 2);
  });
});
