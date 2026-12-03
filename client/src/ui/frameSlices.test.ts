import { describe, expect, it } from 'vitest';
import { nineSlices, type AtlasFrame } from './frameSlices';

const FRAME: AtlasFrame = { x: 10, y: 20, w: 100, h: 80, insets: [30, 20, 30, 20] };

describe('nineSlices', () => {
  it('keeps the corners at their size and stretches the rest over the box', () => {
    const s = nineSlices(FRAME, 2, -100, -50, 200, 100);
    expect(s).toHaveLength(9);
    // the top-left corner: 30 x 20 texels at 2 texels per unit
    expect(s[0]).toEqual({ sx: 10, sy: 20, sw: 30, sh: 20, dx: -100, dy: -50, dw: 15, dh: 10 });
    // the centre takes what the corners leave
    expect(s[4]).toMatchObject({ sx: 40, sy: 40, sw: 40, sh: 40, dx: -85, dy: -40, dw: 170, dh: 80 });
    // the bottom-right corner ends on the box's corner
    const br = s[8];
    expect(br).toMatchObject({ sx: 80, sy: 80, sw: 30, sh: 20 });
    expect(br.dx + br.dw).toBeCloseTo(100);
    expect(br.dy + br.dh).toBeCloseTo(50);
  });

  it('scales the corners with `corner`', () => {
    const s = nineSlices(FRAME, 2, 0, 0, 200, 100, 0.5);
    expect(s[0]).toMatchObject({ dw: 7.5, dh: 5 });
  });

  it('shrinks both corners together on a box too small for them, leaving no gap', () => {
    // corners want 15 + 15 units across a box 20 wide
    const s = nineSlices(FRAME, 2, 0, 0, 20, 100);
    expect(s).toHaveLength(6);
    const [tl, tr] = s;
    expect(tl.dw).toBeCloseTo(10);
    expect(tl.dh).toBeCloseTo(20 / 3);
    expect(tr.dx).toBeCloseTo(10);
    expect(tr.dx + tr.dw).toBeCloseTo(20);
  });

  it('covers the box exactly, piece by piece', () => {
    const s = nineSlices(FRAME, 1.5, 3, 7, 333, 211, 0.8);
    const area = s.reduce((a, p) => a + p.dw * p.dh, 0);
    expect(area).toBeCloseTo(333 * 211);
    expect(Math.min(...s.map((p) => p.dx))).toBeCloseTo(3);
    expect(Math.max(...s.map((p) => p.dy + p.dh))).toBeCloseTo(218);
  });
});
