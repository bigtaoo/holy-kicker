import { describe, expect, it } from 'vitest';
import { TICK_RATE, YARD, type Yard } from '@hk/engine';
import { DIM_HALF, DIM_HOLD, GATE_DIM, clampAxis, clampView, gateLevel, yardDim, yardTint } from './yardLook';

const yard = (o: Partial<Yard> = {}): Yard => ({ n: 1, side: 0, next: 2, sideT: YARD.sideTicks, pause: 0, quota: 100, ...o });

describe('gate light', () => {
  it("burns on the horde's side only, the others dim", () => {
    expect([0, 1, 2, 3].map((side) => gateLevel(yard(), side, 0))).toEqual([1, GATE_DIM, GATE_DIM, GATE_DIM]);
  });

  it("blinks the next side's gates while they warn, from dim to full and back", () => {
    const seen: number[] = [];
    for (let sideT = YARD.warnTicks; sideT > 0; sideT--) {
      const y = yard({ sideT });
      seen.push(gateLevel(y, 2, 0));
      expect(gateLevel(y, 0, 0)).toBe(1);
      expect(gateLevel(y, 1, 0)).toBe(GATE_DIM);
    }
    expect(seen[0]).toBeCloseTo(GATE_DIM, 6);
    expect(Math.max(...seen)).toBeGreaterThan(0.95);
    // more than one full blink: it comes back to dim after its first peak
    expect(Math.min(...seen.slice(seen.indexOf(Math.max(...seen))))).toBeLessThan(GATE_DIM + 0.1);
  });

  it('is out while the doors stand open', () => {
    for (let side = 0; side < 4; side++) expect(gateLevel(yard({ pause: YARD.pauseTicks }), side, 0)).toBe(0);
  });
});

describe('the dark between yards', () => {
  it('falls at the end of the pause, is deepest at the change and clears after it', () => {
    const late = 1000;
    expect(yardDim(yard({ pause: YARD.pauseTicks }), 0, late)).toBe(0);
    const falling = [4, 3, 2, 1].map((pause) => yardDim(yard({ pause }), 0, late));
    for (let i = 1; i < falling.length; i++) expect(falling[i]).toBeGreaterThan(falling[i - 1]);
    // whole at the change and a moment after it, so the camera's cut is never seen
    expect(yardDim(yard({ n: 2 }), 0, 0)).toBe(1);
    expect(yardDim(yard({ n: 2 }), 0, DIM_HOLD)).toBe(1);
    expect(yardDim(yard({ n: 2 }), 0, DIM_HOLD + DIM_HALF / 2)).toBeCloseTo(0.5, 6);
    expect(yardDim(yard({ n: 2 }), 0, DIM_HOLD + DIM_HALF)).toBeCloseTo(0, 6);
    // both halves together: three tenths of a second
    expect(2 * DIM_HALF).toBeCloseTo(0.3, 6);
    expect(YARD.pauseTicks / TICK_RATE).toBeGreaterThan(DIM_HALF);
  });

  it('falls in a stage as the hero comes to a door, whatever its held pause says', () => {
    const late = 1000;
    const held = yard({ pause: 1, stage: {} as Yard['stage'] });
    expect(yardDim(held, 1, late)).toBe(0);
    expect(yardDim(held, 1, late, DIM_HALF)).toBe(0);
    expect(yardDim(held, 1, late, DIM_HALF / 2)).toBeCloseTo(0.5, 6);
    expect(yardDim(held, 1, late, 0)).toBe(1);
  });
});

it('tints every yard differently, the first as drawn', () => {
  const tints = Array.from({ length: YARD.yards }, (_, i) => yardTint(i + 1));
  expect(tints[0]).toBe(0xffffff);
  expect(new Set(tints).size).toBe(YARD.yards);
});

describe('the camera in a walled field', () => {
  it('follows the hero until the view meets the walls', () => {
    expect(clampAxis(100, 500, -900, 900)).toBe(100);
    expect(clampAxis(800, 500, -900, 900)).toBe(400);
    expect(clampAxis(-800, 500, -900, 900)).toBe(-400);
  });

  it('centres an axis the view is larger than', () => {
    expect(clampAxis(300, 960, -900, 900)).toBe(0);
    expect(clampAxis(300, 900, -900, 900)).toBe(0);
    // with room for the HUD above the field, the middle of both
    expect(clampAxis(300, 1200, -1100, 900)).toBe(-100);
  });

  it('clamps each axis on its own, in place', () => {
    // a phone's view on a square yard: across it scrolls, up and down it is centred
    const cam = { x: 850, y: 700 };
    clampView(cam, 540, 1170, { left: -980, right: 980, top: -1180, bottom: 980 });
    expect(cam).toEqual({ x: 440, y: -100 });
  });
});
