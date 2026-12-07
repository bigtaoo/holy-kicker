import { describe, expect, it } from 'vitest';
import { inkBand, WIPE_HALF, wipeDone, wipeEdges } from './inkWipe';

const xs = (pts: number[]): number[] => pts.filter((_, i) => i % 2 === 0);

describe('ink wipe', () => {
  it('covers in the first half and uncovers in the second', () => {
    expect(wipeEdges(0)).toEqual({ front: 0, back: 0 });
    expect(wipeEdges(WIPE_HALF)).toEqual({ front: 1, back: 0 });
    expect(wipeEdges(WIPE_HALF * 1.5).back).toBeCloseTo(0.5);
    expect(wipeEdges(2 * WIPE_HALF)).toEqual({ front: 1, back: 1 });
    expect(wipeDone(2 * WIPE_HALF - 0.001)).toBe(false);
    expect(wipeDone(2 * WIPE_HALF)).toBe(true);
  });

  it('starts off the left, covers the whole screen at mid-wipe and leaves off the right', () => {
    const [w, h] = [1080, 1920];
    expect(Math.max(...xs(inkBand(w, h, 0.001, 0)).slice(0, 25))).toBeLessThan(0);
    const full = inkBand(w, h, 1, 0);
    const front = xs(full).slice(0, 25);
    expect(Math.min(...front)).toBeGreaterThanOrEqual(w);
    expect(Math.max(...xs(full).slice(25))).toBeLessThanOrEqual(0);
    const gone = xs(inkBand(w, h, 1, 0.999)).slice(25);
    expect(Math.min(...gone)).toBeGreaterThan(w * 0.99);
    expect(inkBand(w, h, 1, 1)).toEqual([]);
  });

  it('leans and frays its edges', () => {
    const pts = inkBand(1000, 1000, 0.5, 0);
    const front = xs(pts).slice(0, 25);
    // the top of the leading edge is ahead of its bottom
    expect(front[0]).toBeGreaterThan(front[24] + 150);
    const steps = front.slice(1).map((x, i) => front[i] - x);
    expect(new Set(steps.map((d) => Math.round(d))).size).toBeGreaterThan(3);
  });
});
