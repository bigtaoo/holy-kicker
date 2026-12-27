import { describe, expect, it } from 'vitest';
import { STAGE, TICK_RATE, YARD, type Yard } from '@hk/engine';
import { DIM_HALF, DIM_HOLD, GATE_DIM, clampAxis, clampView, gateLevel, yardDim, yardTint } from './yardLook';

const yard = (o: Partial<Yard> = {}): Yard => ({ n: 1, side: 0, next: 2, sideT: YARD.sideTicks, pause: 0, quota: 100, ...o });

describe('gate light', () => {
  /** Every gate's light, three to a side. */
  const lights = (y: Yard) => Array.from({ length: 12 }, (_, gate) => gateLevel(y, gate, 0));
  const all = (side: number, level: number) => [0, 1, 2].map((i) => [side * 3 + i, level] as const);

  it("burns on the horde's side only, the others dim", () => {
    const now = lights(yard());
    for (const [gate, level] of [...all(0, 1), ...all(1, GATE_DIM), ...all(2, GATE_DIM), ...all(3, GATE_DIM)])
      expect(now[gate]).toBe(level);
  });

  it("blinks the gate a trail serpent waits at, on the horde's side too, and no other", () => {
    for (const gate of [4, 0]) {
      const seen: number[] = [];
      for (let t = STAGE.late.warn; t > 0; t--) {
        const now = Array.from({ length: 12 }, (_, i) => gateLevel(yard(), i, 0, { gate, t }));
        seen.push(now[gate]);
        now.forEach((level, i) => i !== gate && expect(level).toBe(lights(yard())[i]));
      }
      expect(seen[0]).toBe(GATE_DIM);
      expect(Math.max(...seen)).toBeGreaterThan(0.95);
      expect(Math.min(...seen)).toBeLessThan(GATE_DIM + 0.05);
    }
    // the doors are open: it is gone with the horde
    expect(gateLevel(yard({ pause: 9 }), 4, 0, { gate: 4, t: 9 })).toBe(0);
  });

  it("blinks the next side's gates while they warn, from dim to full and back", () => {
    const seen: number[] = [];
    for (let sideT = YARD.warnTicks; sideT > 0; sideT--) {
      const now = lights(yard({ sideT }));
      seen.push(now[6]);
      expect([now[7], now[8]]).toEqual([now[6], now[6]]);
      expect([now[0], now[3]]).toEqual([1, GATE_DIM]);
    }
    expect(seen[0]).toBeCloseTo(GATE_DIM, 6);
    expect(Math.max(...seen)).toBeGreaterThan(0.95);
    // more than one full blink: it comes back to dim after its first peak
    expect(Math.min(...seen.slice(seen.indexOf(Math.max(...seen))))).toBeLessThan(GATE_DIM + 0.1);
  });

  it("blinks the map's own set wave's gates alone until it comes, then burns while it runs in", () => {
    const set = { kind: 'rats' as const, gates: [4], left: STAGE.set.rats.count, t: 9, rest: 0 };
    const at = (o: Partial<typeof set>, sideT: number) => lights(yard({ sideT, set: { ...set, ...o } }));
    const seen = Array.from({ length: 24 }, (_, i) => at({}, YARD.sideTicks - i));
    expect(Math.min(...seen.map((l) => l[4]))).toBeLessThan(GATE_DIM + 0.1);
    expect(Math.max(...seen.map((l) => l[4]))).toBeGreaterThan(0.95);
    for (const l of seen) expect([l[0], l[3], l[5]]).toEqual([1, GATE_DIM, GATE_DIM]);
    expect(at({ left: 3 }, YARD.sideTicks - 6)[4]).toBe(1);
    expect(at({ left: 0 }, YARD.sideTicks - 6)[4]).toBe(GATE_DIM);
    // on the side the horde comes by it stands out too
    const lit = Array.from({ length: 24 }, (_, i) => at({ gates: [1] }, YARD.sideTicks - i)[1]);
    expect(Math.min(...lit)).toBeLessThan(GATE_DIM + 0.1);
  });

  it('is out while the doors stand open', () => {
    expect(Math.max(...lights(yard({ pause: YARD.pauseTicks })))).toBe(0);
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
