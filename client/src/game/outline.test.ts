import { describe, expect, it } from 'vitest';
import type { SheetMeta } from './mobAnim';
import { NIGHT_RIM, nightRim, paddedMeta, rimOffsets } from './outline';

const META: SheetMeta = { frames: 2, flash: 2, cols: 2, frameW: 100, frameH: 200, fps: 10, anchor: [50, 190], height: 160, lift: [0, 4] };

describe('outline', () => {
  it('pads every frame and keeps the feet on the drawing', () => {
    const m = paddedMeta(META, 7);
    expect(m).toMatchObject({ frameW: 114, frameH: 214, anchor: [57, 197], height: 160, lift: [0, 4] });
  });

  it('stamps a ring exactly the rim width out', () => {
    const ring = rimOffsets(7, 12);
    expect(ring).toHaveLength(12);
    for (const [x, y] of ring) expect(Math.hypot(x, y)).toBeCloseTo(7);
  });

  it('sizes the night rim by the drawing, in whole px, never under its floor', () => {
    expect(nightRim(META)).toEqual({ px: 4, color: NIGHT_RIM.color, steps: NIGHT_RIM.steps });
    expect(nightRim({ ...META, height: 200 }).px).toBe(5);
    expect(nightRim({ ...META, height: 20 }).px).toBe(NIGHT_RIM.minPx);
  });
});
