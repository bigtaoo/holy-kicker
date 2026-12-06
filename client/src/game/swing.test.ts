import { describe, expect, it } from 'vitest';
import { jabOut, swingAngle, swingArc } from './swing';

describe('staff swing', () => {
  it('turns a half circle centred on the aim, clockwise when facing right', () => {
    // aim straight down (a quarter turn, y down)
    const a = swingArc(16384, 300, false, 1);
    expect(a.from).toBeCloseTo(0);
    expect(a.to).toBeCloseTo(Math.PI);
    expect(swingAngle(a, 0)).toBeCloseTo(0);
    expect(swingAngle(a, 1)).toBeCloseTo(Math.PI);
    expect(swingAngle(a, 0.5)).toBeGreaterThan(Math.PI / 2);
  });

  it('turns the other way facing left, and all the way round awakened', () => {
    const left = swingArc(16384, 300, false, -1);
    expect(left.from).toBeCloseTo(Math.PI);
    expect(left.to).toBeCloseTo(0);
    const full = swingArc(0, 400, true, 1);
    expect(full.to - full.from).toBeCloseTo(Math.PI * 2);
    expect(full.swing).toBeGreaterThan(left.swing);
  });

  it('jabs along the aim over a narrow wedge for the Thrust, out fast and back slower', () => {
    // aim straight right, a 45 degree half angle
    const a = swingArc(0, 500, false, -1, 8192);
    expect(a.jab).toBe(true);
    expect(a.from).toBeCloseTo(-Math.PI / 4);
    expect(a.to).toBeCloseTo(Math.PI / 4);
    expect(swingAngle(a, 0)).toBeCloseTo(0);
    expect(swingAngle(a, 0.7)).toBeCloseTo(0);
    expect(swingArc(16384, 300, true, 1).jab).toBe(false);
    expect(jabOut(0)).toBe(0);
    expect(jabOut(0.35)).toBeCloseTo(1);
    expect(jabOut(0.2)).toBeGreaterThan(0.2 / 0.35);
    expect(jabOut(0.9)).toBeGreaterThan(0);
    expect(jabOut(0.9)).toBeLessThan(jabOut(0.5));
    expect(jabOut(1)).toBe(0);
  });
});

