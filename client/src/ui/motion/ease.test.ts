import { afterEach, describe, expect, it } from 'vitest';
import { clamp01, inOutSine, lerp, outBack, outCubic, outElastic, spring, springRest, stagger, type Spring } from './ease';
import { EntranceClock } from './clock';
import { motionInstant, setMotionInstant, setStill } from './policy';

describe('easing curves', () => {
  it('start at 0, end at 1 and clamp outside', () => {
    for (const f of [outCubic, outBack, inOutSine, outElastic]) {
      expect(f(0)).toBeCloseTo(0, 6);
      expect(f(1)).toBeCloseTo(1, 6);
      expect(f(-1)).toBeCloseTo(0, 6);
      expect(f(2)).toBeCloseTo(1, 6);
    }
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.4)).toBe(0.4);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });

  it('shape: outCubic is ahead of linear, outBack overshoots, inOutSine is symmetric', () => {
    expect(outCubic(0.5)).toBeGreaterThan(0.8);
    const peak = Math.max(...Array.from({ length: 50 }, (_, i) => outBack(i / 50)));
    expect(peak).toBeGreaterThan(1.05);
    expect(peak).toBeLessThan(1.15);
    expect(inOutSine(0.5)).toBeCloseTo(0.5, 6);
    expect(inOutSine(0.25) + inOutSine(0.75)).toBeCloseTo(1, 6);
  });

  it('staggers list items, capped', () => {
    expect(stagger(0)).toBe(0);
    expect(stagger(3)).toBeCloseTo(0.12);
    expect(stagger(100)).toBe(0.32);
    expect(stagger(-2)).toBe(0);
  });
});

describe('spring', () => {
  const settle = (s: Spring, target: number, dt: number, freq?: number, damping?: number) => {
    let peak = s.x;
    for (let i = 0; i < 300; i++) {
      spring(s, target, dt, freq, damping);
      peak = Math.max(peak, s.x);
    }
    return peak;
  };

  it('reaches its target and overshoots a little when underdamped', () => {
    const s = { x: 0, v: 0 };
    const peak = settle(s, 1, 1 / 60);
    expect(s.x).toBeCloseTo(1, 3);
    expect(peak).toBeGreaterThan(1.02);
    expect(springRest(s, 1)).toBe(true);
    expect(s).toEqual({ x: 1, v: 0 });
  });

  it('does not overshoot when critically damped', () => {
    const s = { x: 0, v: 0 };
    expect(settle(s, 1, 1 / 60, 6, 1)).toBeLessThanOrEqual(1.0001);
  });

  it('moves the same at 30 and 60 fps and survives a long frame', () => {
    const a = { x: 0, v: 0 };
    const b = { x: 0, v: 0 };
    for (let i = 0; i < 6; i++) spring(a, 1, 1 / 60);
    for (let i = 0; i < 3; i++) spring(b, 1, 1 / 30);
    expect(a.x).toBeCloseTo(b.x, 2);
    const c = { x: 0, v: 0 };
    spring(c, 1, 5);
    expect(Number.isFinite(c.x)).toBe(true);
    expect(springRest({ x: 0.5, v: 0 }, 1)).toBe(false);
  });
});

describe('entrance clock and motion switch', () => {
  afterEach(() => {
    setMotionInstant(null);
    setStill(false);
  });

  it('times an entrance by key, once, across rebuilds', () => {
    setMotionInstant(false);
    let now = 1000;
    const clock = new EntranceClock(() => now);
    expect(clock.age('never')).toBeGreaterThan(1e6);
    expect(clock.progress('never', 0.2)).toBe(1);
    expect(clock.begin('panel')).toBe(true);
    expect(clock.progress('panel', 0.2)).toBe(0);
    now += 100;
    expect(clock.begin('panel')).toBe(false);
    expect(clock.progress('panel', 0.2)).toBeCloseTo(0.5);
    expect(clock.progress('panel', 0.2, 0.05)).toBeCloseTo(0.25);
    expect(clock.settled('panel', 0.2)).toBe(false);
    now += 200;
    expect(clock.settled('panel', 0.2)).toBe(true);
    expect(clock.progress('panel', 0)).toBe(1);
    clock.end('panel');
    expect(clock.begin('panel')).toBe(true);
    clock.clear();
    expect(clock.age('panel')).toBeGreaterThan(1e6);
  });

  it('starts settled when motion is instant', () => {
    setMotionInstant(true);
    const clock = new EntranceClock(() => 0);
    clock.start('panel');
    expect(clock.settled('panel', 1)).toBe(true);
  });

  it('is instant when forced or with ?still, else follows the system', () => {
    setMotionInstant(null);
    expect(motionInstant()).toBe(false);
    setStill(true);
    expect(motionInstant()).toBe(true);
    setMotionInstant(false);
    expect(motionInstant()).toBe(false);
  });
});
