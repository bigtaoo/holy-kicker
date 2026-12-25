import { describe, expect, it } from 'vitest';
import { YARD } from '../yard';
import { playYard, wallShare } from './yardProbe';

// The numbers `npm run yard` judges the yards by. One seed each: the verdict itself takes 24.

describe('yard probe', () => {
  it('measures a run through the five yards', () => {
    const r = playYard('five', 'casual', 3, false);
    expect(r).toMatchObject({ won: true, timeout: false, wave: 20 });
    expect(r.yards).toHaveLength(YARD.yards);
    expect(r.yards.reduce((a, b) => a + b, 0)).toBeCloseTo(r.seconds, 5);
    expect(r.kills).toBeGreaterThan(1000);
    expect(r.screen).toBeGreaterThan(r.near);
    expect(r.wallHurt).toBeLessThanOrEqual(r.hurt);
    for (const share of [r.moving, r.wallTime, r.late]) {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(100);
    }
  });

  it('knows no yards or walls on the open field', () => {
    const r = playYard('open', 'still', 3, true);
    expect(r).toMatchObject({ moving: 0, wallTime: 0, wallHurt: 0, late: 0, yards: [] });
    expect(r.seconds).toBeGreaterThan(60);
  });

  it('measures a stage: its yards, its doors and where it ended', () => {
    const r = playYard('stage', 'casual', 2, false, { chapter: 1, stage: 1, first: true });
    expect(r).toMatchObject({ won: true, yard: 5, alive: true });
    expect(r.yards).toHaveLength(5);
    expect(r.doors).toHaveLength(4);
    expect(r.signs[3]).toBe('hall');
    for (const t of r.doors) expect(t).toBeGreaterThan(1);
    // the fights leave out the time the doors stood open
    const fought = r.rooms.reduce((a, x) => a + x.seconds, 0);
    expect(fought + r.doors.reduce((a, b) => a + b, 0)).toBeCloseTo(r.seconds, 0);
    expect(r.rooms.reduce((a, x) => a + x.kills, 0)).toBe(r.kills);
    expect(Object.values(r.hurtBy).reduce((a, b) => a + b, 0)).toBe(r.hurt);
    expect(r.most).toBeGreaterThan(r.screen);
  }, 400_000);

  it('weighs the wall zone by the shape of the yard', () => {
    for (const wide of [false, true]) {
      expect(wallShare(wide)).toBeGreaterThan(25);
      expect(wallShare(wide)).toBeLessThan(45);
    }
  });
});
