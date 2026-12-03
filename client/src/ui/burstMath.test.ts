import { describe, expect, it } from 'vitest';
import { burstSparks, dustPuffs, rayState } from './burstMath';

describe('dustPuffs', () => {
  it('starts at the landing, rolls out to both sides within the spread and fades', () => {
    expect(dustPuffs(4, 0, 100).every((p) => p.x === 0 && p.alpha === 0)).toBe(true);
    const mid = dustPuffs(6, 0.5, 100);
    expect(mid.some((p) => p.x < 0)).toBe(true);
    expect(mid.some((p) => p.x > 0)).toBe(true);
    expect(mid.every((p) => Math.abs(p.x) <= 100 && p.y <= 0 && p.alpha > 0)).toBe(true);
    expect(dustPuffs(6, 1, 100).every((p) => p.alpha === 0)).toBe(true);
  });

  it('draws the same frame every time', () => {
    expect(dustPuffs(5, 0.3, 80)).toEqual(dustPuffs(5, 0.3, 80));
  });
});

describe('burstSparks', () => {
  it('flings sparks out to about the reach, falling and shrinking, gone at the end', () => {
    const start = burstSparks(8, 0, 200);
    expect(start.every((s) => Math.hypot(s.x, s.y) < 1e-9)).toBe(true);
    const out = burstSparks(8, 0.6, 200);
    for (const s of out) expect(Math.hypot(s.x, s.y)).toBeLessThan(200 + 60);
    // spread all round: some up, some down
    expect(out.some((s) => s.y < 0)).toBe(true);
    expect(out.some((s) => s.y > 0)).toBe(true);
    expect(burstSparks(8, 1, 200).every((s) => s.alpha === 0)).toBe(true);
    expect(burstSparks(8, 0.9, 200, 20)[0].size).toBeLessThan(burstSparks(8, 0.1, 200, 20)[0].size);
  });
});

describe('rayState', () => {
  it('flashes up to its peak, then fades as it opens out', () => {
    expect(rayState(0)[0]).toBe(0);
    expect(rayState(0.15, 0.6)[0]).toBeCloseTo(0.6);
    expect(rayState(1)[0]).toBeCloseTo(0);
    expect(rayState(1)[1]).toBeGreaterThan(rayState(0)[1]);
  });
});
