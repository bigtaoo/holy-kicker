import { describe, expect, it } from 'vitest';
import { fusePhase, hazardGlow, propScale, soldierRanks, ventGlow, warnShare } from './groundLook';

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

  it("follows a fuse ghost's clock: lit, dashing, counting down, at rest", () => {
    // warn 30, dash 45: lit from -75 to -46, dashing from -45 to -1
    expect(fusePhase(-75, 30, 45, 36)).toEqual({ phase: 'lit', k: 0 });
    expect(fusePhase(-60, 30, 45, 36)).toEqual({ phase: 'lit', k: 0.5 });
    expect(fusePhase(-45, 30, 45, 36)).toEqual({ phase: 'dash', k: 0 });
    expect(fusePhase(-9, 30, 45, 36).phase).toBe('dash');
    expect(fusePhase(-9, 30, 45, 36).k).toBeCloseTo(0.8);
    expect(fusePhase(36, 30, 45, 36)).toEqual({ phase: 'count', k: 0 });
    expect(fusePhase(9, 30, 45, 36)).toEqual({ phase: 'count', k: 0.75 });
    expect(fusePhase(0, 30, 45, 36)).toEqual({ phase: null, k: 0 });
  });

  it('stands the ghost soldiers in two staggered ranks inside their band', () => {
    const r = soldierRanks(1300, 120, 110);
    expect(r.length).toBe(46);
    expect(new Set(r.map((q) => q.side))).toEqual(new Set([-54, 54]));
    expect(r.every((q) => q.along >= -1300 && q.along <= 1300)).toBe(true);
    // the second rank stands between the first one's men
    expect(r[23].along - r[0].along).toBeCloseTo(2600 / 23 / 2);
    expect(soldierRanks(10, 120, 110).length).toBe(2);
  });

  it('shrinks a worn prop a little, never past three quarters', () => {
    expect(propScale(6, 6)).toBe(1);
    expect(propScale(3, 6)).toBe(0.875);
    expect(propScale(0, 6)).toBe(0.75);
    expect(propScale(9, 6)).toBe(1);
  });

  it('wells a vent up to its blast and lets it die down after', () => {
    expect(ventGlow(120, 120, 30)).toBe(0);
    expect(ventGlow(105, 120, 30)).toBe(0.5);
    expect(ventGlow(90, 120, 30)).toBe(1);
    expect(ventGlow(75, 120, 30)).toBe(0.5);
    expect(ventGlow(10, 120, 30)).toBe(0);
    expect(ventGlow(130, 120, 30)).toBe(0);
  });
});
