import { describe, expect, it } from 'vitest';
import { heroShadowPose, type ShadowPose } from './heroShadow';

const pose = (x: number, y: number, tilt: number, height = 120) => heroShadowPose({ x: 0, y: 0, rx: 0, ry: 0 }, x, y, tilt, height);

describe('heroShadowPose', () => {
  it('lies at the feet of a standing hero, wherever he walks', () => {
    expect(pose(310, -45, 0)).toEqual({ x: 310, y: -45, rx: 34, ry: 11 });
    expect(pose(-900, 1200, 0)).toMatchObject({ x: -900, y: 1200 });
  });

  it('is smaller under a shorter monk', () => {
    const novice = pose(0, 0, 0, 106);
    expect(novice.rx).toBeCloseTo(34 * 106 / 120);
    expect(novice.ry).toBeCloseTo(11 * 106 / 120);
  });

  it('slides under the body and widens as he tips over, the same to either side', () => {
    const right = pose(100, 50, 1.35);
    const left = pose(100, 50, -1.35);
    expect(right.x).toBeGreaterThan(140);
    expect(right.x - 100).toBeCloseTo(100 - left.x);
    expect(right.y).toBe(50);
    expect(right.rx).toBeGreaterThan(45);
    expect(left.rx).toBe(right.rx);
    // the shadow stays under him: it ends before his head does
    expect(right.x + right.rx).toBeLessThan(100 + 120);
  });

  it('writes into the pose it is given', () => {
    const out: ShadowPose = { x: 0, y: 0, rx: 0, ry: 0 };
    expect(heroShadowPose(out, 1, 2, 0, 120)).toBe(out);
  });
});
