import { describe, expect, it } from 'vitest';
import { edgePoint } from './edgePoint';

describe('edgePoint', () => {
  it('is null for a target on screen', () => {
    expect(edgePoint(100, -200, 0, 0, 500, 900, 80)).toBeNull();
  });

  it('pins a target to the right onto the inset right edge', () => {
    const at = edgePoint(2000, 0, 0, 0, 500, 900, 80)!;
    expect(at.x).toBeCloseTo(420);
    expect(at.y).toBeCloseTo(0);
    expect(at.angle).toBeCloseTo(0);
  });

  it('meets the nearer edge along the line to a diagonal target', () => {
    const at = edgePoint(-2900, 3100, 100, 100, 500, 900, 80)!;
    // the side edge comes first: 420 across, as far down
    expect(at.x).toBeCloseTo(100 - 420);
    expect(at.y).toBeCloseTo(100 + 420);
    expect(at.angle).toBeCloseTo((3 * Math.PI) / 4);
  });
});
