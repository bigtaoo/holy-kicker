import { describe, expect, it } from 'vitest';
import { POP, popScale } from './haulPanel';

describe('haul popup pop', () => {
  it('grows the box past full size and settles on it', () => {
    expect(popScale(0)).toBeCloseTo(0.6);
    const peak = Math.max(...Array.from({ length: 20 }, (_, i) => popScale((i / 20) * POP)));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.15);
    expect(popScale(POP)).toBe(1);
    expect(popScale(10)).toBe(1);
  });
});
