import { describe, expect, it } from 'vitest';
import type { BuildSlot } from './buildSlots';
import { COUNTDOWN_PULSE, PLATE_TIME, SHEEN_EVERY, SHEEN_SWEEP, SLAM, SLAM_FROM, SPARK_LIFE, bannerPose, clipBox, countdownPulses,
  dealsBetween, flightPoint, plateOffset, sheenPoly, slotChange, sparkPose } from './hudMotion';

describe('bannerPose', () => {
  it('slams in from big and settles at its size with the ink drawn', () => {
    expect(bannerPose(0)).toEqual({ scale: SLAM_FROM, alpha: 0, ink: 0 });
    expect(bannerPose(SLAM / 2).scale).toBeLessThan(SLAM_FROM);
    expect(bannerPose(SLAM / 2).alpha).toBe(1);
    expect(bannerPose(2)).toEqual({ scale: 1, alpha: 1, ink: 1 });
  });

  it('brushes the ink on after the slam starts', () => {
    expect(bannerPose(SLAM * 0.3).ink).toBe(0);
    expect(bannerPose(SLAM).ink).toBeGreaterThan(0);
    expect(bannerPose(SLAM).ink).toBeLessThan(1);
  });
});

describe('plateOffset', () => {
  it('slides in, stays and slides out within its time', () => {
    expect(plateOffset(-0.1)).toBe(1);
    expect(plateOffset(0)).toBe(1);
    expect(plateOffset(0.1)).toBeGreaterThan(0);
    expect(plateOffset(0.5)).toBe(0);
    expect(plateOffset(PLATE_TIME - 0.05)).toBeGreaterThan(0);
    expect(plateOffset(PLATE_TIME)).toBeNull();
  });
});

describe('sparkPose', () => {
  it('flies out and fades, gone after its life', () => {
    const start = sparkPose(0, 3)!;
    expect(start).toMatchObject({ x: 0, y: 0, alpha: 1, scale: 1 });
    const mid = sparkPose(SPARK_LIFE / 2, 3)!;
    expect(Math.hypot(mid.x, mid.y)).toBeGreaterThan(5);
    expect(mid.alpha).toBeLessThan(1);
    expect(sparkPose(SPARK_LIFE, 3)).toBeNull();
    expect(sparkPose(-0.01, 3)).toBeNull();
  });

  it('fans sparks out in turn', () => {
    const a = sparkPose(0.1, 0)!;
    const b = sparkPose(0.1, 4)!;
    expect(Math.sign(a.x)).toBe(-Math.sign(b.x));
  });
});

describe('slotChange', () => {
  const slot = (
    o: Partial<BuildSlot>,
  ): BuildSlot => ({ kind: 'spell', icon: null, level: 0, state: 'empty', needs: null, ...o } as BuildSlot);
  const lit = slot({ icon: 'bell' as BuildSlot['icon'], level: 1, state: 'owned' as BuildSlot['state'] });

  it('tells a new item, a level, an evolution and anything else', () => {
    expect(slotChange(lit, lit)).toBe('none');
    expect(slotChange(slot({}), lit)).toBe('new');
    expect(slotChange(lit, { ...lit, level: 2 })).toBe('level');
    expect(slotChange(lit, { ...lit, state: 'evolved' })).toBe('evolve');
    expect(slotChange(lit, { ...lit, icon: 'fish' as BuildSlot['icon'] })).toBe('redraw');
    expect(slotChange(lit, { ...lit, needs: 'fish' as BuildSlot['needs'] })).toBe('redraw');
    expect(slotChange(lit, { ...lit, ins: true })).toBe('redraw');
  });
});

describe('flightPoint', () => {
  const from = { x: 540, y: 1100 };
  const to = { x: 900, y: 200 };

  it('runs from the card to the slot, shrinking to the slot', () => {
    expect(flightPoint(0, from, to, 0.5)).toEqual({ ...from, scale: 1 });
    const end = flightPoint(1, from, to, 0.5);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    expect(end.scale).toBeCloseTo(0.5);
  });

  it('bows out toward the slot side, not straight', () => {
    const mid = flightPoint(0.3, from, to, 1);
    const k = (mid.y - from.y) / (to.y - from.y);
    expect(mid.x).toBeGreaterThan(from.x + (to.x - from.x) * k);
    const left = flightPoint(0.3, from, { x: 100, y: 200 }, 1);
    const kl = (left.y - from.y) / (200 - from.y);
    expect(left.x).toBeLessThan(from.x + (100 - from.x) * kl);
  });
});

describe('countdownPulses', () => {
  it('pulses in the last seconds only', () => {
    expect(countdownPulses(null)).toBe(false);
    expect(countdownPulses(0)).toBe(false);
    expect(countdownPulses(1)).toBe(true);
    expect(countdownPulses(COUNTDOWN_PULSE)).toBe(true);
    expect(countdownPulses(COUNTDOWN_PULSE + 1)).toBe(false);
  });
});

describe('dealsBetween', () => {
  it('counts each deal start once across frames', () => {
    const starts = [0, 0.08, 0.16];
    expect(dealsBetween(0, 0.016, starts)).toBe(1);
    expect(dealsBetween(0.016, 0.05, starts)).toBe(0);
    expect(dealsBetween(0.05, 0.2, starts)).toBe(2);
    let n = 0;
    for (let a = 0; a < 1; a += 0.016) n += dealsBetween(a, a + 0.016, starts);
    expect(n).toBe(3);
  });
});

describe('sheenPoly', () => {
  it('sweeps a band inside the card, then rests until the next sweep', () => {
    const early = sheenPoly(SHEEN_SWEEP * 0.4, 400, 600, 10);
    expect(early).not.toBeNull();
    for (let i = 0; i < early!.length; i += 2) {
      expect(Math.abs(early![i])).toBeLessThanOrEqual(190 + 1e-6);
      expect(Math.abs(early![i + 1])).toBeLessThanOrEqual(290 + 1e-6);
    }
    expect(sheenPoly(SHEEN_SWEEP + 0.1, 400, 600, 10)).toBeNull();
    const again = sheenPoly(SHEEN_EVERY + SHEEN_SWEEP * 0.4, 400, 600, 10)!;
    again.forEach((v, i) => expect(v).toBeCloseTo(early![i]));
    expect(sheenPoly(-1, 400, 600, 10)).toBeNull();
  });
});

describe('clipBox', () => {
  it('keeps a polygon inside, cuts one across and drops one outside', () => {
    const inside = [0, 0, 10, 0, 10, 10, 0, 10];
    expect(clipBox(inside, -5, -5, 20, 20)).toEqual(inside);
    const cut = clipBox([-10, 0, 10, 0, 10, 10, -10, 10], 0, 0, 20, 20);
    expect(Math.min(...cut.filter((_, i) => i % 2 === 0))).toBe(0);
    expect(clipBox([30, 30, 40, 30, 40, 40], 0, 0, 20, 20)).toEqual([]);
  });
});
