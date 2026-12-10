import { describe, expect, it } from 'vitest';
import { BALANCE, type SlowBeat } from '../meta/balance';
import { beatLength, beatZoom, openingZoom, slowScale, SlowMo } from './slowMo';

const CARD: SlowBeat = { stop: 0, hold: 0.5, ease: 0.5, scale: 0.3, zoom: 1 };
const HIT: SlowBeat = { stop: 0.05, hold: 0.1, ease: 0.4, scale: 0.35, zoom: 1.06 };

describe('slowScale', () => {
  it('holds the scale, eases back up and is full speed outside the beat', () => {
    expect(slowScale(-0.1, CARD)).toBe(1);
    expect(slowScale(0, CARD)).toBe(0.3);
    expect(slowScale(0.49, CARD)).toBe(0.3);
    expect(slowScale(0.75, CARD)).toBeCloseTo(0.65);
    expect(slowScale(1, CARD)).toBe(1);
    expect(slowScale(Infinity, CARD)).toBe(1);
  });

  it('stands still for the stop, then slows, then eases back', () => {
    expect(slowScale(0, HIT)).toBe(0);
    expect(slowScale(0.049, HIT)).toBe(0);
    expect(slowScale(0.05, HIT)).toBe(0.35);
    expect(slowScale(0.149, HIT)).toBe(0.35);
    expect(slowScale(0.35, HIT)).toBeCloseTo(0.675);
    expect(slowScale(0.55, HIT)).toBe(1);
  });

  it('after its stop never slows below its scale nor speeds past 1, and only speeds up once easing', () => {
    for (const b of [CARD, HIT, BALANCE.firstRun.slowMo.card, BALANCE.firstRun.slowMo.elite]) {
      let last = 0;
      for (let t = b.stop; t < beatLength(b) + 0.2; t += 0.01) {
        const k = slowScale(t, b);
        expect(k).toBeGreaterThanOrEqual(b.scale);
        expect(k).toBeLessThanOrEqual(1);
        expect(k).toBeGreaterThanOrEqual(last);
        last = k;
      }
    }
  });

  it("keeps the elite's hit-stop a blow, not a stall: still for 2 to 3 frames at 30 Hz, the whole beat under half a second", () => {
    const b = BALANCE.firstRun.slowMo.elite;
    expect(b.stop).toBeGreaterThanOrEqual(2 / 30);
    expect(b.stop).toBeLessThanOrEqual(3 / 30);
    expect(beatLength(b)).toBeLessThan(0.5);
  });
});

describe('beatZoom', () => {
  it('snaps in at once, holds through the stop, and eases back out to 1 by the end', () => {
    expect(beatZoom(-0.1, HIT)).toBe(1);
    expect(beatZoom(0, HIT)).toBe(1.06);
    expect(beatZoom(0.049, HIT)).toBe(1.06);
    expect(beatZoom(0.05, HIT)).toBeCloseTo(1.06);
    expect(beatZoom(0.3, HIT)).toBeGreaterThan(1);
    expect(beatZoom(0.3, HIT)).toBeLessThan(1.06);
    expect(beatZoom(0.55, HIT)).toBe(1);
  });

  it('is 1 throughout a beat without a punch', () => {
    for (let t = 0; t < 1.2; t += 0.1) expect(beatZoom(t, CARD)).toBe(1);
  });
});

describe('SlowMo', () => {
  it("ends the kick's beat at once on the kick, and leaves another kind's beat alone", () => {
    const s = new SlowMo();
    s.start('kick');
    expect(s.step(0.1)).toBe(BALANCE.firstRun.slowMo.kick.scale);
    s.end('card');
    expect(s.kind).toBe('kick');
    s.end('kick');
    expect(s.kind).toBeNull();
    expect(s.step(0.1)).toBe(1);
    expect(s.zoom).toBe(1);
  });

  it('is full speed until started, then slow, then full speed again after its seconds', () => {
    const s = new SlowMo();
    expect(s.step(0.1)).toBe(1);
    expect(s.kind).toBeNull();
    s.start();
    expect(s.kind).toBe('card');
    const b = BALANCE.firstRun.slowMo.card;
    expect(s.step(0.1)).toBe(b.scale);
    for (let t = 0.1; t < beatLength(b); t += 0.1) s.step(0.1);
    expect(s.step(0.1)).toBe(1);
    expect(s.kind).toBeNull();
  });

  it("plays the elite's beat: still, slow, then full speed, with the camera's punch", () => {
    const s = new SlowMo();
    s.start('elite');
    const b = BALANCE.firstRun.slowMo.elite;
    expect(s.step(1 / 60)).toBe(0);
    expect(s.zoom).toBeGreaterThan(1);
    for (let t = 1 / 60; t < beatLength(b) + 0.05; t += 1 / 60) s.step(1 / 60);
    expect(s.step(1 / 60)).toBe(1);
    expect(s.zoom).toBe(1);
    expect(s.kind).toBeNull();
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
