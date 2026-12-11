import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '@hk/engine';
import { summonPose } from './summonPose';

describe('summonPose', () => {
  it('lifts a pouncing lion highest mid-leap and lands it squashed on the ground', () => {
    const mid = summonPose('lion', 0.5, 0, 0);
    expect(mid.lift).toBeGreaterThan(summonPose('lion', 0.2, 0, 0).lift);
    const land = summonPose('lion', 1, 0, 0);
    expect(land.lift).toBe(0);
    expect(land.sy).toBeLessThan(1);
    expect(summonPose('lion', -1, 0, 0).lift).toBeLessThanOrEqual(6);
  });

  it('raises a wooden man out of the ground, then twists it once after a sweep', () => {
    expect(summonPose('wooden', 0, 1, 0).sy).toBe(0);
    expect(summonPose('wooden', TICK_RATE, 1, 0)).toMatchObject({ sx: 1, sy: 1 });
    expect(summonPose('wooden', TICK_RATE, 0.15, 0).sx).toBeCloseTo(-1, 6);
    expect(Math.abs(summonPose('wooden', TICK_RATE, 0.075, 0).sx)).toBeCloseTo(0.15, 6);
  });

  it('floats a lantern up from chest height and sets it down where its fire falls', () => {
    expect(summonPose('lantern', 0, 0, 0).lift).toBe(60);
    expect(summonPose('lantern', 0.5, 0, 0).lift).toBeGreaterThan(150);
    expect(summonPose('lantern', 1, 0, 0).lift).toBeCloseTo(0, 6);
  });
});
