import { describe, expect, it } from 'vitest';
import { eaveShape, sweepLength } from './eaveShape';

const ys = (flat: number[]) => flat.filter((_, i) => i % 2 === 1);
const xs = (flat: number[]) => flat.filter((_, i) => i % 2 === 0);

describe('eave shape', () => {
  it('spans the beam and rises at both ends', () => {
    const { body } = eaveShape(1000, 40, 60);
    expect(Math.min(...xs(body))).toBe(0);
    expect(Math.max(...xs(body))).toBe(1000);
    // the tips are the highest points, `curl` above the flat top
    expect(Math.min(...ys(body))).toBeCloseTo(-60);
    const top = ys(body.slice(0, body.length / 2));
    expect(top[0]).toBeCloseTo(-60);
    expect(top[top.length - 1]).toBeCloseTo(-60);
  });

  it('is flat and full depth in the middle', () => {
    const { body } = eaveShape(1000, 40, 60);
    const half = body.length / 2;
    const middle = xs(body.slice(0, half)).findIndex((x) => x > 400);
    expect(body[middle * 2 + 1]).toBe(0);
    // the bottom edge runs back right to left: its point at the same x
    const bottom = body.slice(half);
    const j = xs(bottom).findIndex((x) => x === body[middle * 2]);
    expect(bottom[j * 2 + 1]).toBeCloseTo(40);
  });

  it('thins to a point at the tips', () => {
    const { body } = eaveShape(1000, 40, 60);
    const tipDepth = body[body.length - 1]! - body[1]!;
    expect(tipDepth).toBeCloseTo(8);
  });

  it('hangs its tips down when turned over', () => {
    const { body } = eaveShape(800, 30, 50, false);
    expect(Math.max(...ys(body))).toBeCloseTo(50);
    expect(Math.min(...ys(body))).toBeGreaterThanOrEqual(-30.001);
  });

  it('keeps its trim inside the beam, short of the tips', () => {
    const { trim } = eaveShape(1000, 40, 60);
    expect(Math.min(...xs(trim))).toBeGreaterThan(0);
    expect(Math.max(...xs(trim))).toBeLessThan(1000);
    expect(ys(trim).every((y) => y >= -60 && y <= 40)).toBe(true);
  });

  it('sweeps over a fifth of a short beam at most', () => {
    expect(sweepLength(300, 100)).toBe(60);
    expect(sweepLength(2000, 30)).toBe(120);
    expect(eaveShape(100, 0, 10).body).toEqual([0, 0, 100, 0, 100, 0, 0, 0]);
  });
});
