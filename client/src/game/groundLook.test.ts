import { describe, expect, it } from 'vitest';
import { hazardGlow, warnShare } from './groundLook';

describe('ground look', () => {
  it('fills the warning ring in over the warning, full once it strikes', () => {
    expect(warnShare(0, 10)).toBe(0);
    expect(warnShare(5, 10)).toBe(0.5);
    expect(warnShare(20, 10)).toBe(1);
    expect(warnShare(3, 0)).toBe(1);
  });

  it('pops a hazard in and fades it out at the end of its life, never below a trace', () => {
    expect(hazardGlow(0, 10, 40)).toBe(0.15);
    expect(hazardGlow(3, 10, 40)).toBe(1);
    expect(hazardGlow(37, 10, 40)).toBe(0.5);
    expect(hazardGlow(40, 10, 40)).toBe(0.15);
  });
});
