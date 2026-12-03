import { describe, expect, it } from 'vitest';
import { BALANCE } from '../meta/balance';
import { openingZoom, slowScale, SlowMo } from './slowMo';

describe('slowScale', () => {
  it('holds the scale for half its time, eases back up and is full speed outside it', () => {
    expect(slowScale(-0.1, 1, 0.3)).toBe(1);
    expect(slowScale(0, 1, 0.3)).toBe(0.3);
    expect(slowScale(0.49, 1, 0.3)).toBe(0.3);
    expect(slowScale(0.75, 1, 0.3)).toBeCloseTo(0.65);
    expect(slowScale(1, 1, 0.3)).toBe(1);
    expect(slowScale(Infinity, 1, 0.3)).toBe(1);
  });

  it('never slows below its scale nor speeds past 1', () => {
    for (let t = 0; t < 1.2; t += 0.01) {
      const k = slowScale(t, 1, 0.3);
      expect(k).toBeGreaterThanOrEqual(0.3);
      expect(k).toBeLessThanOrEqual(1);
    }
  });
});

describe('SlowMo', () => {
  it('is full speed until started, then slow, then full speed again after its seconds', () => {
    const s = new SlowMo();
    expect(s.step(0.1)).toBe(1);
    s.start();
    expect(s.step(0.1)).toBe(BALANCE.firstRun.slowMo.scale);
    for (let t = 0; t < BALANCE.firstRun.slowMo.secs; t += 0.1) s.step(0.1);
    expect(s.step(0.1)).toBe(1);
  });
});

describe('openingZoom', () => {
  const z = { scale: 1.2, hold: 20, ease: 25 };
  it('starts close, holds, then eases out to 1 and stays there', () => {
    expect(openingZoom(0, z)).toBe(1.2);
    expect(openingZoom(20, z)).toBe(1.2);
    expect(openingZoom(32.5, z)).toBeCloseTo(1.1);
    expect(openingZoom(45, z)).toBe(1);
    expect(openingZoom(600, z)).toBe(1);
  });

  it('only ever zooms in, and never moves back in once out', () => {
    let last = Infinity;
    for (let s = 0; s < 60; s += 0.5) {
      const k = openingZoom(s);
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(last);
      last = k;
    }
  });
});
